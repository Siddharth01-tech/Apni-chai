import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';

const ORDER_STEPS = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Brewing' },
  { key: 'out_for_delivery', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_BADGE_MAP = {
  placed: 'bg-[#EAF0EA] text-[#203F2D]',
  confirmed: 'bg-[#EAF0EA] text-[#203F2D]',
  preparing: 'bg-[#FAF5EB] text-[#8B6532] border border-[#E8DCC8]',
  out_for_delivery: 'bg-[#203F2D] text-white',
  delivered: 'bg-[#EDF7EE] text-[#1D6329] border border-[#CDE9D0]',
  cancelled: 'bg-[#FEECEB] text-[#B42318] border border-[#FECDCA]',
};

const TASTE_NOTE_OPTIONS = [
  'Balanced Spices',
  'Kadak & Strong',
  'Fresh Ginger Kick',
  'Aromatic Cardamom',
  'Rich Creamy Milk',
  'Piping Hot',
];

/**
 * Customer Orders & Live Tracking Screen for Apni Chai:
 * - Clean white editorial design system
 * - Fetches GET /api/v1/orders/my-orders with pagination
 * - Detailed order inspection (GET /api/v1/orders/:id) & payment receipt (GET /api/v1/payments/order/:orderId)
 * - Live status progress stepper + statusHistory timeline + live refresh
 * - Order cancellation (PATCH /api/v1/orders/:id/cancel) for placed/confirmed orders
 * - Verified-purchase review submission (POST /api/v1/reviews) for delivered order items
 */
export default function Orders({ onNavigate }) {
  const { token, isAuthenticated, loading: authLoading, apiBaseUrl } = useAuth();

  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelModalFor, setShowCancelModalFor] = useState(null);

  // Review modal state for delivered items
  const [reviewTarget, setReviewTarget] = useState(null); // { orderId, item }
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewTasteNotes, setReviewTasteNotes] = useState([]);
  const [submittingReview, setSubmittingReview] = useState(false);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const fetchOrders = useCallback(async (targetPage = page) => {
    if (!isAuthenticated || !token) return;
    try {
      setLoading(true);
      const res = await fetch(`${apiBaseUrl}/orders/my-orders?page=${targetPage}&limit=10`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load orders.');
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setTotalPages(data.totalPages || 1);
      setTotalOrders(data.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, token, apiBaseUrl, page]);

  useEffect(() => {
    let isMounted = true;
    if (!isAuthenticated || !token) return;

    fetch(`${apiBaseUrl}/orders/my-orders?page=${page}&limit=10`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success) {
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          setTotalPages(data.totalPages || 1);
          setTotalOrders(data.total || 0);
        } else {
          setError(data.message || 'Failed to load orders.');
        }
      })
      .catch((err) => {
        if (isMounted) setError(err.message);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, token, apiBaseUrl, page]);

  // Load order detail + payment record when inspecting an order
  const inspectOrder = useCallback(async (orderId) => {
    if (!token) return;
    try {
      const [orderRes, payRes] = await Promise.all([
        fetch(`${apiBaseUrl}/orders/${orderId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${apiBaseUrl}/payments/order/${orderId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]);

      const orderData = await orderRes.json();
      if (orderRes.ok && orderData.success && orderData.order) {
        setSelectedOrder(orderData.order);
      }

      if (payRes) {
        const payData = await payRes.json();
        if (payRes.ok && payData.success) {
          setPaymentInfo(payData.payment);
        } else {
          setPaymentInfo(null);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }, [token, apiBaseUrl]);

  // Live poll selected active order every 15s
  useEffect(() => {
    if (!selectedOrder) return;
    const isActive = ['placed', 'confirmed', 'preparing', 'out_for_delivery'].includes(selectedOrder.orderStatus);
    if (!isActive) return;

    const timer = setInterval(() => {
      inspectOrder(selectedOrder._id);
    }, 15000);
    return () => clearInterval(timer);
  }, [selectedOrder, inspectOrder]);

  const handleCancelOrder = async () => {
    if (!showCancelModalFor) return;
    try {
      setCancellingId(showCancelModalFor._id);
      const res = await fetch(`${apiBaseUrl}/orders/${showCancelModalFor._id}/cancel`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reason: cancelReason.trim() || 'Cancelled by customer.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to cancel order.');
      }

      setNotice(`Order #${showCancelModalFor.orderNumber} cancelled.`);
      setShowCancelModalFor(null);
      setCancelReason('');
      await fetchOrders(page);
      if (selectedOrder?._id === showCancelModalFor._id && data.order) {
        setSelectedOrder(data.order);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;

    try {
      setSubmittingReview(true);
      const res = await fetch(`${apiBaseUrl}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: reviewTarget.item.product,
          orderId: reviewTarget.orderId,
          rating: reviewRating,
          title: reviewTitle.trim(),
          comment: reviewComment.trim(),
          tasteNotes: reviewTasteNotes,
          wouldRecommend: reviewRating >= 3,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit review.');
      }

      setNotice(`Thank you! Your review for ${reviewTarget.item.productName} has been submitted.`);
      setReviewTarget(null);
      setReviewRating(5);
      setReviewTitle('');
      setReviewComment('');
      setReviewTasteNotes([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!authLoading && !isAuthenticated) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">MY ORDERS</p>
          <h1 className="font-serif text-3xl font-bold text-[#203F2D] mb-3">Sign In to Track Orders</h1>
          <p className="text-sm text-[#666B65] mb-7">
            View your past chai orders, track live delivery status, and leave verified brew reviews.
          </p>
          <button
            type="button"
            onClick={() => handleLink('/login')}
            className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 rounded-full text-sm cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  const getStepIndex = (status) => {
    const idx = ORDER_STEPS.findIndex((s) => s.key === status);
    return idx === -1 ? 0 : idx;
  };

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Breadcrumb & Header */}
        <nav className="flex items-center gap-2 text-xs text-[#666B65] mb-3" aria-label="Breadcrumb">
          <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
          <span>/</span>
          <span className="text-[#20251F] font-semibold">My Orders</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8EAE6] pb-5 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
              ORDER HISTORY & LIVE TRACKING
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mt-1">
              My Chai Orders
            </h1>
            <p className="text-xs sm:text-sm text-[#666B65] mt-1">
              {totalOrders} {totalOrders === 1 ? 'order' : 'orders'} placed with Apni Chai.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fetchOrders(page)}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-xs font-medium text-[#20251F] cursor-pointer"
            >
              ↻ Refresh Status
            </button>
            <button
              type="button"
              onClick={() => handleLink('/menu')}
              className="px-5 py-2 rounded-full bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium cursor-pointer"
            >
              + Order Fresh Chai
            </button>
          </div>
        </div>

        {/* Notifications */}
        {notice && (
          <div className="mb-6 px-4 py-3 rounded-2xl bg-[#EDF7EE] border border-[#CDE9D0] text-[#1D6329] text-xs sm:text-sm flex justify-between items-center">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer font-bold">✕</button>
          </div>
        )}
        {error && (
          <div className="mb-6 px-4 py-3 rounded-2xl bg-[#FEECEB] border border-[#FECDCA] text-[#B42318] text-xs sm:text-sm flex justify-between items-center">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer font-bold">✕</button>
          </div>
        )}

        {/* Loading State */}
        {loading && orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#666B65]">
            Loading your chai orders...
          </div>
        ) : orders.length === 0 ? (
          /* Empty Orders State */
          <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-10 text-center max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 11h13a4 4 0 0 1 4 4v0a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11z" />
                <path d="M17 11v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-2" />
                <path d="M2 19h17" />
              </svg>
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#203F2D] mb-2">No Orders Yet</h2>
            <p className="text-sm text-[#666B65] mb-6">
              You have not ordered a cup yet. Explore our slow-simmered blends and start your first brew!
            </p>
            <button
              type="button"
              onClick={() => handleLink('/menu')}
              className="bg-[#203F2D] hover:bg-[#294B36] text-white text-sm font-medium px-7 py-3 rounded-full cursor-pointer"
            >
              Explore Chai Menu
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            {/* LEFT: Orders List */}
            <div className="lg:col-span-7 space-y-4">
              {orders.map((order) => {
                const isSelected = selectedOrder?._id === order._id;
                const canCancel = ['placed', 'confirmed'].includes(order.orderStatus);
                const formattedDate = new Date(order.createdAt).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={order._id}
                    className={`rounded-3xl border p-5 sm:p-6 transition-all ${
                      isSelected
                        ? 'bg-[#FAF8F5] border-[#203F2D] shadow-sm'
                        : 'bg-white border-[#E8EAE6] hover:border-[#D9DFD7]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EAE6]/70 pb-3.5 mb-3.5">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-serif font-bold text-lg text-[#20251F]">
                            #{order.orderNumber}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                            STATUS_BADGE_MAP[order.orderStatus] || 'bg-[#EAF0EA] text-[#203F2D]'
                          }`}>
                            {order.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#666B65] mt-1">{formattedDate}</p>
                      </div>

                      <div className="text-right">
                        <p className="font-bold text-lg text-[#203F2D]">₹{order.totalAmount}</p>
                        <p className="text-[11px] text-[#666B65] uppercase">
                          {order.paymentMethod === 'cod' ? 'COD' : 'Online'} ·{' '}
                          <span className={order.paymentStatus === 'paid' ? 'text-[#1D6329] font-semibold' : ''}>
                            {order.paymentStatus}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Items Summary */}
                    <div className="space-y-2 mb-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs sm:text-sm">
                          <div className="min-w-0">
                            <span className="font-medium text-[#20251F]">
                              {item.quantity} × {item.productName}
                            </span>
                            <span className="text-[#666B65] text-xs ml-2 capitalize">
                              ({item.size})
                            </span>
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            <span className="font-semibold text-[#20251F]">₹{item.totalPrice}</span>
                            {order.orderStatus === 'delivered' && (
                              <button
                                type="button"
                                onClick={() => setReviewTarget({ orderId: order._id, item })}
                                className="text-[11px] font-semibold text-[#203F2D] bg-[#EAF0EA] hover:bg-[#203F2D] hover:text-white px-2.5 py-1 rounded-full transition-colors cursor-pointer"
                              >
                                ★ Review
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Mini Live Stepper (for non-cancelled orders) */}
                    {order.orderStatus !== 'cancelled' && (
                      <div className="mb-4 pt-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[#666B65] mb-1.5">
                          {ORDER_STEPS.map((step, i) => {
                            const active = i <= getStepIndex(order.orderStatus);
                            return (
                              <span key={step.key} className={active ? 'text-[#203F2D]' : 'text-[#9A9890]'}>
                                {step.label}
                              </span>
                            );
                          })}
                        </div>
                        <div className="w-full h-1.5 bg-[#E8EAE6] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#203F2D] rounded-full transition-all duration-500"
                            style={{
                              width: `${((getStepIndex(order.orderStatus) + 1) / ORDER_STEPS.length) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8EAE6]/60">
                      <button
                        type="button"
                        onClick={() => inspectOrder(order._id)}
                        className="text-xs font-semibold text-[#203F2D] hover:underline cursor-pointer"
                      >
                        {isSelected ? 'Viewing Details →' : 'View Live Tracking & Details →'}
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setShowCancelModalFor(order)}
                          className="text-xs font-medium text-[#B42318] hover:underline cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    ← Previous
                  </button>
                  <span className="text-xs text-[#666B65]">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>

            {/* RIGHT: Sticky Order Tracking & Details Drawer */}
            <div className="lg:col-span-5 sticky top-28">
              {selectedOrder ? (
                <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 shadow-sm space-y-5">
                  <div className="flex items-start justify-between border-b border-[#E8EAE6] pb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">
                        LIVE ORDER TRACKER
                      </span>
                      <h2 className="font-serif text-2xl font-bold text-[#20251F]">
                        #{selectedOrder.orderNumber}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="text-xs text-[#666B65] hover:text-[#20251F] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {/* Status History Timeline */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#666B65] mb-3">
                      Status Timeline
                    </h3>
                    <div className="space-y-3 border-l-2 border-[#EAF0EA] pl-4 ml-1.5">
                      {(selectedOrder.statusHistory || []).map((entry, idx) => (
                        <div key={idx} className="relative">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#203F2D] absolute -left-[21px] top-1.5" />
                          <p className="text-xs font-bold text-[#20251F] capitalize">
                            {entry.status?.replace(/_/g, ' ')}
                          </p>
                          {entry.note && (
                            <p className="text-xs text-[#666B65]">{entry.note}</p>
                          )}
                          {entry.changedAt && (
                            <p className="text-[10px] text-[#9A9890] mt-0.5">
                              {new Date(entry.changedAt).toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delivery Address */}
                  {selectedOrder.deliveryAddress && (
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8EAE6]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B6532] mb-1">
                        DELIVERING TO
                      </p>
                      <p className="text-xs font-semibold text-[#20251F]">
                        {selectedOrder.deliveryAddress.fullName} ({selectedOrder.deliveryAddress.phone})
                      </p>
                      <p className="text-xs text-[#666B65] mt-0.5 leading-relaxed">
                        {selectedOrder.deliveryAddress.houseNumber}, {selectedOrder.deliveryAddress.street}
                        {selectedOrder.deliveryAddress.area ? `, ${selectedOrder.deliveryAddress.area}` : ''},{' '}
                        {selectedOrder.deliveryAddress.city}, {selectedOrder.deliveryAddress.state} -{' '}
                        {selectedOrder.deliveryAddress.postalCode}
                      </p>
                    </div>
                  )}

                  {/* Payment & Bill Breakdown */}
                  <div className="p-4 rounded-2xl border border-[#E8EAE6] text-xs space-y-1.5 text-[#666B65]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-semibold text-[#20251F]">₹{selectedOrder.subtotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee</span>
                      <span className="font-semibold text-[#20251F]">
                        {selectedOrder.deliveryFee === 0 ? 'FREE' : `₹${selectedOrder.deliveryFee}`}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E8EAE6] text-sm font-bold text-[#203F2D]">
                      <span>Total</span>
                      <span>₹{selectedOrder.totalAmount}</span>
                    </div>
                    {paymentInfo && (
                      <div className="pt-2 border-t border-[#E8EAE6] text-[11px] flex justify-between">
                        <span>Transaction ID</span>
                        <span className="font-mono text-[#20251F]">{paymentInfo.transactionId}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 text-center">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#8B6532] mb-1">
                    LIVE TRACKING
                  </p>
                  <h3 className="font-serif text-xl font-bold text-[#203F2D] mb-2">
                    Select an Order
                  </h3>
                  <p className="text-xs text-[#666B65] leading-relaxed">
                    Click &ldquo;View Live Tracking &amp; Details&rdquo; on any order card to view its real-time brewing timeline, delivery address, and payment receipt.
                  </p>
                </div>
              )}
            </div>

          </div>
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModalFor && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8EAE6] rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="font-serif text-xl font-bold text-[#20251F] mb-2">
              Cancel Order #{showCancelModalFor.orderNumber}?
            </h3>
            <p className="text-xs text-[#666B65] mb-4">
              Orders can only be cancelled while in &lsquo;placed&rsquo; or &lsquo;confirmed&rsquo; status.
            </p>
            <textarea
              rows="2"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancellation..."
              className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl p-3 text-xs sm:text-sm mb-4 focus:outline-none focus:border-[#203F2D]"
            />
            <div className="flex gap-3">
              <button
                type="button"
                disabled={cancellingId === showCancelModalFor._id}
                onClick={handleCancelOrder}
                className="flex-1 bg-[#B42318] hover:bg-[#912018] text-white text-xs font-semibold py-3 rounded-full cursor-pointer disabled:opacity-60"
              >
                {cancellingId ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
              <button
                type="button"
                onClick={() => setShowCancelModalFor(null)}
                className="flex-1 border border-[#E8EAE6] text-xs font-medium py-3 rounded-full cursor-pointer"
              >
                Keep Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-[#E8EAE6] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E8EAE6] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">
                  VERIFIED PURCHASE REVIEW
                </span>
                <h3 className="font-serif text-xl font-bold text-[#203F2D]">
                  Rate {reviewTarget.item.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="text-xs text-[#666B65] cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Star Rating */}
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#666B65] mb-1.5">
                YOUR RATING
              </span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className={`text-2xl cursor-pointer transition-transform hover:scale-110 ${
                      star <= reviewRating ? 'text-[#8B6532]' : 'text-[#D9DFD7]'
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <input
                type="text"
                maxLength={100}
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Review headline (optional)"
                className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
              />
            </div>

            <div>
              <textarea
                rows="3"
                required
                minLength={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Tell us about the aroma, spice balance, and warmth..."
                className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl p-3 text-sm focus:outline-none focus:border-[#203F2D]"
              />
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#666B65] mb-1.5">
                TASTE NOTES
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TASTE_NOTE_OPTIONS.map((note) => {
                  const selected = reviewTasteNotes.includes(note);
                  return (
                    <button
                      key={note}
                      type="button"
                      onClick={() =>
                        setReviewTasteNotes((prev) =>
                          selected ? prev.filter((n) => n !== note) : [...prev, note]
                        )
                      }
                      className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                        selected
                          ? 'bg-[#203F2D] text-white border-[#203F2D]'
                          : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6]'
                      }`}
                    >
                      {note}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3 rounded-full text-sm cursor-pointer disabled:opacity-60"
            >
              {submittingReview ? 'Submitting Review...' : 'Submit Review'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
