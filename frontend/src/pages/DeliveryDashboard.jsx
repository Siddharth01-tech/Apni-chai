import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';

/**
 * Delivery Partner Dashboard for Apni Chai (/delivery):
 * - Role guard for delivery, delivery_partner, and admin roles
 * - Fetches GET /api/v1/delivery/assigned?status=active|completed
 * - Updates delivery status (PATCH /api/v1/delivery/order/:id/status)
 * - Records live GPS or manual coordinates (POST /api/v1/delivery/location)
 */
export default function DeliveryDashboard({ onNavigate }) {
  const { user, token, isAuthenticated, loading: authLoading, apiBaseUrl } = useAuth();

  const [tab, setTab] = useState('active'); // 'active' | 'completed'
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  // Location tracking state per order
  const [latInput, setLatInput] = useState('26.9124');
  const [lngInput, setLngInput] = useState('75.7873');
  const [lastLocations, setLastLocations] = useState({});
  const [sendingLocationId, setSendingLocationId] = useState(null);

  const isDeliveryStaff =
    isAuthenticated &&
    ['delivery', 'delivery_partner', 'admin'].includes(user?.role);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const notify = useCallback((type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const refreshDeliveries = useCallback(async () => {
    if (!isDeliveryStaff || !token) return;
    try {
      setLoading(true);
      const res = await fetch(`${apiBaseUrl}/delivery/assigned?status=${tab}&page=${page}&limit=10`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load deliveries.');
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [isDeliveryStaff, token, apiBaseUrl, tab, page, notify]);

  useEffect(() => {
    let isMounted = true;
    if (!isDeliveryStaff || !token) return;

    fetch(`${apiBaseUrl}/delivery/assigned?status=${tab}&page=${page}&limit=10`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success) {
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          setTotalPages(data.totalPages || 1);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isDeliveryStaff, token, apiBaseUrl, tab, page]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    try {
      setUpdatingId(orderId);
      const res = await fetch(`${apiBaseUrl}/delivery/order/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          note:
            nextStatus === 'out_for_delivery'
              ? 'Delivery partner picked up piping hot chai flask.'
              : 'Delivered safely to customer doorstep.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update delivery status.');
      }

      notify('success', data.message || `Status updated to ${nextStatus}.`);
      await refreshDeliveries();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const sendCoordinates = async (orderId, latitude, longitude) => {
    try {
      setSendingLocationId(orderId);
      const res = await fetch(`${apiBaseUrl}/delivery/location`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId,
          latitude: Number(latitude),
          longitude: Number(longitude),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to record location.');
      }
      setLastLocations((prev) => ({
        ...prev,
        [orderId]: data.coordinates,
      }));
      notify('success', `Updated GPS location for order.`);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSendingLocationId(null);
    }
  };

  const handleShareDeviceGps = (orderId) => {
    if (!navigator.geolocation) {
      sendCoordinates(orderId, latInput, lngInput);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setLatInput(lat);
        setLngInput(lng);
        sendCoordinates(orderId, lat, lng);
      },
      () => {
        sendCoordinates(orderId, latInput, lngInput);
      },
      { timeout: 6000 }
    );
  };

  if (!authLoading && !isDeliveryStaff) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">
            DELIVERY PARTNER PORTAL
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#203F2D] mb-3">
            {isAuthenticated ? 'Delivery Access Required' : 'Sign In as Delivery Partner'}
          </h1>
          <p className="text-sm text-[#666B65] mb-6">
            {isAuthenticated
              ? 'This dashboard is restricted to authorized Apni Chai delivery partners and admins.'
              : 'Please sign in with your delivery partner credentials to view assigned deliveries.'}
          </p>
          <button
            type="button"
            onClick={() => handleLink(isAuthenticated ? '/' : '/login')}
            className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 rounded-full text-sm cursor-pointer"
          >
            {isAuthenticated ? 'Return Home' : 'Sign In'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8EAE6] pb-5 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
              DISPATCH & LIVE TRACKING
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mt-1">
              Delivery Partner Console
            </h1>
            <p className="text-xs sm:text-sm text-[#666B65] mt-1">
              Manage assigned chai runs, update doorstep delivery status, and stream GPS coordinates.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshDeliveries}
            className="px-4 py-2 rounded-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-xs font-medium text-[#20251F] cursor-pointer self-start sm:self-auto"
          >
            ↻ Refresh Queue
          </button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`mb-6 px-4 py-3 rounded-2xl border text-xs sm:text-sm flex justify-between items-center ${
            feedback.type === 'success'
              ? 'bg-[#EDF7EE] border-[#CDE9D0] text-[#1D6329]'
              : 'bg-[#FEECEB] border-[#FECDCA] text-[#B42318]'
          }`}>
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Active vs Completed Tabs */}
        <div className="flex items-center gap-2 mb-6">
          {[
            { id: 'active', label: 'Active Deliveries' },
            { id: 'completed', label: 'Completed Runs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                setTab(t.id);
              }}
              className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                tab === t.id
                  ? 'bg-[#203F2D] text-white shadow-2xs'
                  : 'bg-[#FAF8F5] text-[#20251F] border border-[#E8EAE6] hover:bg-[#EAF0EA]/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Deliveries List */}
        {loading && orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#666B65]">Loading assigned deliveries...</div>
        ) : orders.length === 0 ? (
          <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-10 text-center">
            <h2 className="font-serif text-xl font-bold text-[#203F2D] mb-1">
              {tab === 'active' ? 'No Active Deliveries Right Now' : 'No Completed Deliveries Yet'}
            </h2>
            <p className="text-xs sm:text-sm text-[#666B65]">
              {tab === 'active'
                ? 'Confirmed and preparing chai orders will appear here for dispatch.'
                : 'Delivered orders will appear in this log.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const loc = lastLocations[order._id];
              return (
                <div key={order._id} className="bg-white border border-[#E8EAE6] rounded-3xl p-5 sm:p-6 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8EAE6]/70 pb-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-serif text-xl font-bold text-[#20251F]">
                          #{order.orderNumber}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#EAF0EA] text-[#203F2D]">
                          {order.orderStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[#666B65] mt-1">
                        {order.items.map((i) => `${i.quantity}× ${i.productName} (${i.size})`).join(' · ')}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-bold text-lg text-[#203F2D]">₹{order.totalAmount}</p>
                      <p className="text-[11px] font-semibold uppercase text-[#8B6532]">
                        {order.paymentMethod === 'cod' && order.paymentStatus !== 'paid'
                          ? `Collect Cash: ₹${order.totalAmount}`
                          : 'Paid Online'}
                      </p>
                    </div>
                  </div>

                  {/* Destination & Actions Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    <div className="md:col-span-6 bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532] mb-1">
                        CUSTOMER & DROP LOCATION
                      </p>
                      <p className="text-sm font-semibold text-[#20251F]">
                        {order.deliveryAddress?.fullName} ·{' '}
                        <a href={`tel:${order.deliveryAddress?.phone}`} className="text-[#203F2D] underline">
                          {order.deliveryAddress?.phone}
                        </a>
                      </p>
                      <p className="text-xs text-[#666B65] mt-1 leading-relaxed">
                        {order.deliveryAddress?.houseNumber}, {order.deliveryAddress?.street}
                        {order.deliveryAddress?.area ? `, ${order.deliveryAddress.area}` : ''},{' '}
                        {order.deliveryAddress?.city}, {order.deliveryAddress?.state} -{' '}
                        {order.deliveryAddress?.postalCode}
                      </p>
                      {order.notes && (
                        <p className="text-[11px] text-[#8B6532] mt-2 font-medium">
                          Note: &ldquo;{order.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="md:col-span-6 space-y-3">
                      {tab === 'active' && (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {order.orderStatus !== 'out_for_delivery' && (
                              <button
                                type="button"
                                disabled={updatingId === order._id}
                                onClick={() => handleStatusUpdate(order._id, 'out_for_delivery')}
                                className="flex-1 bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium py-2.5 px-4 rounded-full cursor-pointer disabled:opacity-60"
                              >
                                Pick Up &amp; Out for Delivery
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={updatingId === order._id}
                              onClick={() => handleStatusUpdate(order._id, 'delivered')}
                              className="flex-1 bg-[#1D6329] hover:bg-[#175021] text-white text-xs font-medium py-2.5 px-4 rounded-full cursor-pointer disabled:opacity-60"
                            >
                              ✓ Mark Delivered
                            </button>
                          </div>

                          {/* GPS / Coordinate Broadcast */}
                          <div className="p-3 rounded-2xl border border-[#E8EAE6] bg-white space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#666B65]">
                                LIVE GPS PING
                              </span>
                              {loc && (
                                <span className="text-[10px] text-[#1D6329] font-medium">
                                  Sent ({loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)})
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={latInput}
                                onChange={(e) => setLatInput(e.target.value)}
                                placeholder="Lat"
                                className="w-24 bg-[#FAF8F5] border border-[#E8EAE6] rounded-lg px-2 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={lngInput}
                                onChange={(e) => setLngInput(e.target.value)}
                                placeholder="Lng"
                                className="w-24 bg-[#FAF8F5] border border-[#E8EAE6] rounded-lg px-2 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                disabled={sendingLocationId === order._id}
                                onClick={() => handleShareDeviceGps(order._id)}
                                className="px-3.5 py-1.5 rounded-full border border-[#203F2D] text-[#203F2D] hover:bg-[#EAF0EA] text-xs font-medium cursor-pointer disabled:opacity-60"
                              >
                                {sendingLocationId === order._id ? 'Sending...' : 'Share Live Location'}
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-6">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs disabled:opacity-40 cursor-pointer"
            >
              ← Prev
            </button>
            <span className="text-xs text-[#666B65]">Page {page} of {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs disabled:opacity-40 cursor-pointer"
            >
              Next →
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
