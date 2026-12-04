import React, { useState, useEffect } from 'react';
import { useCart } from '../context/useCart';
import { useAuth } from '../context/useAuth';

const EMPTY_ADDRESS = {
  label: 'Home',
  fullName: '',
  phone: '',
  houseNumber: '',
  street: '',
  area: '',
  city: '',
  state: '',
  pinCode: '',
  isDefault: true,
};

/**
 * Checkout & Payment Page for Apni Chai:
 * - Clean white editorial design system
 * - Delivery address selection from GET /api/v1/users/address + inline new address creation
 * - Payment method selection: Online (Razorpay / Simulated) vs Cash on Delivery (COD)
 * - Order creation via POST /api/v1/orders
 * - Payment initialization (POST /api/v1/payments/order) & verification (POST /api/v1/payments/verify)
 * - Order confirmation receipt with link to live order tracking (/orders)
 */
export default function Checkout({ onNavigate }) {
  const { items, subtotal, clearCart } = useCart();
  const { user, token, isAuthenticated, apiBaseUrl, updateUser } = useAuth();

  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [selectedAddressId, setSelectedAddressId] = useState(() => {
    const def = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
    return def?._id || '';
  });
  const [loadingAddresses, setLoadingAddresses] = useState(false);

  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({
    ...EMPTY_ADDRESS,
    fullName: user?.name || '',
    phone: user?.phone || '',
  });
  const [savingAddress, setSavingAddress] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('online'); // 'online' | 'cod'
  const [notes, setNotes] = useState(() => {
    try {
      return sessionStorage.getItem('apnichai_checkout_notes') || '';
    } catch {
      return '';
    }
  });

  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  // Simulated online payment modal state (when Razorpay keys are not configured on backend)
  const [simulatedPaymentModal, setSimulatedPaymentModal] = useState(null); // { order, payment }
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  // Match backend ordercontroller.js fee rule (free >= ₹199, else ₹25)
  const backendDeliveryFee = subtotal === 0 ? 0 : subtotal >= 199 ? 0 : 25;
  const grandTotal = subtotal + backendDeliveryFee;

  // Fetch saved addresses on mount when authenticated
  useEffect(() => {
    let isMounted = true;
    if (!isAuthenticated || !token) return;

    fetch(`${apiBaseUrl}/users/address`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && Array.isArray(data.addresses)) {
          setAddresses(data.addresses);
          const def = data.addresses.find((a) => a.isDefault) || data.addresses[0];
          if (def?._id) {
            setSelectedAddressId(def._id);
          } else {
            setShowNewAddressForm(true);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoadingAddresses(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, token, apiBaseUrl]);

  const handleSaveNewAddress = async (e) => {
    e.preventDefault();
    setError(null);

    if (
      !newAddress.fullName.trim() ||
      !newAddress.phone.trim() ||
      !newAddress.houseNumber.trim() ||
      !newAddress.street.trim() ||
      !newAddress.city.trim() ||
      !newAddress.state.trim() ||
      !newAddress.pinCode.trim()
    ) {
      setError('Please complete all required delivery address fields.');
      return;
    }

    try {
      setSavingAddress(true);
      const res = await fetch(`${apiBaseUrl}/users/address`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAddress),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save delivery address.');
      }

      if (Array.isArray(data.addresses)) {
        setAddresses(data.addresses);
        if (user) {
          updateUser({ ...user, addresses: data.addresses });
        }
      }
      if (data.address?._id) {
        setSelectedAddressId(data.address._id);
      }
      setShowNewAddressForm(false);
      setNewAddress({ ...EMPTY_ADDRESS, fullName: user?.name || '', phone: user?.phone || '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingAddress(false);
    }
  };

  const openRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const finalizeOrderSuccess = async (order) => {
    await clearCart();
    try {
      sessionStorage.removeItem('apnichai_checkout_notes');
    } catch {}
    setConfirmedOrder(order);
  };

  const handleVerifyPayment = async (order, paymentDetails = {}) => {
    try {
      setVerifyingPayment(true);
      const res = await fetch(`${apiBaseUrl}/payments/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: order._id,
          ...paymentDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Payment verification failed.');
      }
      setSimulatedPaymentModal(null);
      await finalizeOrderSuccess(data.order || order);
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handlePlaceOrder = async () => {
    setError(null);

    if (!isAuthenticated) {
      handleLink('/login');
      return;
    }

    if (items.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    const chosenAddress = addresses.find((a) => a._id === selectedAddressId);
    if (!chosenAddress) {
      setError('Please select or add a delivery address before placing your order.');
      return;
    }

    try {
      setPlacingOrder(true);

      // Map cart items using valid MongoDB ObjectIds when available
      const mappedItems = items
        .map((item) => {
          const prodId = item.product?._id || item.product?.id;
          const isObjectId = typeof prodId === 'string' && /^[0-9a-fA-F]{24}$/.test(prodId);
          return isObjectId
            ? {
                product: prodId,
                productName: item.name,
                size: item.size,
                quantity: item.quantity,
                customization: item.customization,
              }
            : null;
        })
        .filter(Boolean);

      const orderPayload = {
        deliveryAddress: {
          fullName: chosenAddress.fullName,
          phone: chosenAddress.phone,
          houseNumber: chosenAddress.houseNumber,
          street: chosenAddress.street,
          area: chosenAddress.area || '',
          city: chosenAddress.city,
          state: chosenAddress.state,
          postalCode: chosenAddress.pinCode || chosenAddress.postalCode,
        },
        paymentMethod,
        notes: notes.trim(),
        ...(mappedItems.length > 0 ? { items: mappedItems } : {}),
      };

      const orderRes = await fetch(`${apiBaseUrl}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(orderPayload),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success || !orderData.order) {
        throw new Error(orderData.message || 'Failed to place order.');
      }

      const createdOrder = orderData.order;

      // Cash on Delivery finishes immediately
      if (paymentMethod === 'cod') {
        await finalizeOrderSuccess(createdOrder);
        return;
      }

      // Online payment: initialize via /payments/order
      const payRes = await fetch(`${apiBaseUrl}/payments/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId: createdOrder._id }),
      });

      const payData = await payRes.json();
      if (!payRes.ok || !payData.success) {
        throw new Error(payData.message || 'Unable to initialize online payment.');
      }

      // Handle simulated mode when Razorpay keys are absent
      if (payData.mode === 'simulated' || !payData.razorpayOrder) {
        setSimulatedPaymentModal({
          order: createdOrder,
          payment: payData.payment,
        });
        return;
      }

      // Handle live Razorpay checkout
      const loaded = await openRazorpayScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay checkout. Please try again or choose COD.');
      }

      const options = {
        key: payData.keyId,
        amount: payData.razorpayOrder.amount,
        currency: payData.razorpayOrder.currency || 'INR',
        name: 'Apni Chai',
        description: `Order #${createdOrder.orderNumber}`,
        order_id: payData.razorpayOrder.id,
        prefill: {
          name: chosenAddress.fullName,
          email: user?.email || '',
          contact: chosenAddress.phone,
        },
        theme: {
          color: '#203F2D',
        },
        handler: async (response) => {
          await handleVerifyPayment(createdOrder, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      setError(err.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  // =========================================================================
  // ORDER CONFIRMED RECEIPT VIEW
  // =========================================================================
  if (confirmedOrder) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-lg w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-5">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">
            ORDER CONFIRMED
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#203F2D] mb-2">
            Your Chai is Brewing!
          </h1>
          <p className="text-sm text-[#666B65] leading-relaxed mb-6">
            Order <strong className="text-[#20251F]">#{confirmedOrder.orderNumber}</strong> has been placed. We will keep you updated at every step.
          </p>

          <div className="p-5 bg-white rounded-2xl border border-[#E8EAE6] mb-6 text-left text-xs sm:text-sm space-y-2 text-[#666B65]">
            <div className="flex justify-between">
              <span>Order Number</span>
              <span className="font-bold text-[#20251F]">#{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Paid / Due</span>
              <span className="font-bold text-[#203F2D]">₹{confirmedOrder.totalAmount}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment Method</span>
              <span className="font-semibold text-[#20251F] uppercase">
                {confirmedOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Payment Status</span>
              <span className={`font-semibold capitalize ${
                confirmedOrder.paymentStatus === 'paid' ? 'text-[#1D6329]' : 'text-[#8B6532]'
              }`}>
                {confirmedOrder.paymentStatus}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Order Status</span>
              <span className="font-semibold text-[#203F2D] capitalize">{confirmedOrder.orderStatus}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => handleLink('/orders')}
              className="flex-1 bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 px-6 rounded-full text-sm transition-all shadow-sm cursor-pointer"
            >
              Track Order Live →
            </button>
            <button
              type="button"
              onClick={() => handleLink('/menu')}
              className="flex-1 border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-[#20251F] font-medium py-3.5 px-6 rounded-full text-sm transition-all cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTH / EMPTY CART GUARD
  // =========================================================================
  if (!isAuthenticated) {
    return (
      <div className="bg-white min-h-[70vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8">
          <h1 className="font-serif text-2xl font-bold text-[#203F2D] mb-2">Sign In to Checkout</h1>
          <p className="text-sm text-[#666B65] mb-6">
            Please sign in to select your delivery address and place your chai order.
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

  if (items.length === 0) {
    return (
      <div className="bg-white min-h-[70vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8">
          <h1 className="font-serif text-2xl font-bold text-[#203F2D] mb-2">No Items in Cart</h1>
          <p className="text-sm text-[#666B65] mb-6">
            Add freshly brewed chai to your cart before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={() => handleLink('/menu')}
            className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 rounded-full text-sm cursor-pointer"
          >
            Browse Chai Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Breadcrumb & Header */}
        <nav className="flex items-center gap-2 text-xs text-[#666B65] mb-3" aria-label="Breadcrumb">
          <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
          <span>/</span>
          <a href="/cart" onClick={(e) => handleLink('/cart', e)} className="hover:text-[#203F2D]">Cart</a>
          <span>/</span>
          <span className="text-[#20251F] font-semibold">Checkout</span>
        </nav>

        <div className="border-b border-[#E8EAE6] pb-4 mb-8">
          <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
            SECURE CHECKOUT
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mt-1">
            Delivery & Payment
          </h1>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 bg-[#FEECEB] border border-[#FECDCA] text-[#B42318] text-xs sm:text-sm px-4 py-3 rounded-2xl flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="font-bold cursor-pointer">✕</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">

          {/* LEFT: Address + Payment Method + Notes */}
          <div className="lg:col-span-7 space-y-8">

            {/* Step 1: Delivery Address */}
            <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">STEP 1</span>
                  <h2 className="font-serif text-xl font-bold text-[#20251F]">Select Delivery Address</h2>
                </div>
                {!showNewAddressForm && (
                  <button
                    type="button"
                    onClick={() => setShowNewAddressForm(true)}
                    className="text-xs font-semibold text-[#203F2D] hover:underline cursor-pointer"
                  >
                    + Add New Address
                  </button>
                )}
              </div>

              {loadingAddresses && (
                <p className="text-xs text-[#666B65] mb-3">Loading saved addresses...</p>
              )}

              {addresses.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
                  {addresses.map((addr) => {
                    const selected = selectedAddressId === addr._id;
                    return (
                      <button
                        key={addr._id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr._id)}
                        className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FAF8F5] border-[#203F2D] ring-1 ring-[#203F2D]'
                            : 'bg-white border-[#E8EAE6] hover:border-[#203F2D]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#EAF0EA] text-[#203F2D]">
                            {addr.label || 'Home'}
                          </span>
                          <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            selected ? 'border-[#203F2D] bg-[#203F2D]' : 'border-[#D9DFD7]'
                          }`}>
                            {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#20251F]">{addr.fullName}</p>
                        <p className="text-xs text-[#666B65] mt-0.5 leading-relaxed">
                          {addr.houseNumber}, {addr.street}{addr.area ? `, ${addr.area}` : ''}, {addr.city}, {addr.state} - {addr.pinCode}
                        </p>
                        <p className="text-[11px] font-medium text-[#20251F] mt-1.5">{addr.phone}</p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline Add Address Form */}
              {showNewAddressForm && (
                <form onSubmit={handleSaveNewAddress} className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-5 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-bold text-base text-[#20251F]">New Delivery Address</h3>
                    {addresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowNewAddressForm(false)}
                        className="text-xs text-[#666B65] hover:text-[#20251F] cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Full Name *"
                      value={newAddress.fullName}
                      onChange={(e) => setNewAddress((p) => ({ ...p, fullName: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Phone Number *"
                      value={newAddress.phone}
                      onChange={(e) => setNewAddress((p) => ({ ...p, phone: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="House / Flat No. *"
                      value={newAddress.houseNumber}
                      onChange={(e) => setNewAddress((p) => ({ ...p, houseNumber: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Street / Road *"
                      value={newAddress.street}
                      onChange={(e) => setNewAddress((p) => ({ ...p, street: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      placeholder="Area / Landmark"
                      value={newAddress.area}
                      onChange={(e) => setNewAddress((p) => ({ ...p, area: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="City *"
                      value={newAddress.city}
                      onChange={(e) => setNewAddress((p) => ({ ...p, city: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="State *"
                      value={newAddress.state}
                      onChange={(e) => setNewAddress((p) => ({ ...p, state: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="PIN Code *"
                      value={newAddress.pinCode}
                      onChange={(e) => setNewAddress((p) => ({ ...p, pinCode: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium px-5 py-2.5 rounded-full cursor-pointer disabled:opacity-60"
                  >
                    {savingAddress ? 'Saving Address...' : 'Save & Use Address'}
                  </button>
                </form>
              )}
            </section>

            {/* Step 2: Payment Method */}
            <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">STEP 2</span>
              <h2 className="font-serif text-xl font-bold text-[#20251F] mb-4">Payment Method</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('online')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'online'
                      ? 'bg-[#FAF8F5] border-[#203F2D] ring-1 ring-[#203F2D]'
                      : 'bg-white border-[#E8EAE6] hover:border-[#203F2D]/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-[#20251F]">Pay Online</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#EAF0EA] text-[#203F2D]">
                      UPI / Card
                    </span>
                  </div>
                  <p className="text-xs text-[#666B65]">
                    Instant secure checkout via Razorpay (UPI, Cards, Netbanking).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'bg-[#FAF8F5] border-[#203F2D] ring-1 ring-[#203F2D]'
                      : 'bg-white border-[#E8EAE6] hover:border-[#203F2D]/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-[#20251F]">Cash on Delivery</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#FAF8F5] border border-[#E8EAE6] text-[#666B65]">
                      COD
                    </span>
                  </div>
                  <p className="text-xs text-[#666B65]">
                    Pay in cash or UPI when your hot chai flask arrives at your door.
                  </p>
                </button>
              </div>
            </section>

            {/* Step 3: Brewing Notes */}
            <section className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-6">
              <label htmlFor="checkout-notes" className="block text-xs font-bold uppercase tracking-wider text-[#20251F] mb-2">
                Delivery & Brewing Instructions (Optional)
              </label>
              <textarea
                id="checkout-notes"
                rows="2"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Ring the bell gently, extra hot ginger steep..."
                className="w-full bg-white border border-[#E8EAE6] rounded-xl p-3 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D] resize-none"
              />
            </section>

          </div>

          {/* RIGHT: Sticky Order Summary */}
          <div className="lg:col-span-5 sticky top-28">
            <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-7 shadow-sm">
              <h2 className="font-serif text-xl font-bold text-[#20251F] border-b border-[#E8EAE6] pb-4 mb-4">
                Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})
              </h2>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1 pb-4 border-b border-[#E8EAE6]">
                {items.map((item) => (
                  <div key={item._id} className="flex items-start justify-between gap-3 text-xs sm:text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#20251F] truncate">
                        {item.quantity} × {item.name}
                      </p>
                      <p className="text-[11px] text-[#666B65]">
                        {item.sizeLabel || item.size} · {item.customization?.sugar} · {item.customization?.milk}
                      </p>
                    </div>
                    <span className="font-semibold text-[#20251F] flex-shrink-0">₹{item.totalPrice}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 py-4 text-xs sm:text-sm text-[#666B65] border-b border-[#E8EAE6]">
                <div className="flex justify-between">
                  <span>Items Subtotal</span>
                  <span className="font-semibold text-[#20251F]">₹{subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Fee {subtotal >= 199 ? '(Free ≥ ₹199)' : ''}</span>
                  <span className={backendDeliveryFee === 0 ? 'font-bold text-[#203F2D]' : 'font-semibold text-[#20251F]'}>
                    {backendDeliveryFee === 0 ? 'FREE' : `₹${backendDeliveryFee}`}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-baseline py-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#666B65]">TOTAL PAYABLE</span>
                <span className="font-serif text-3xl font-bold text-[#203F2D]">₹{grandTotal}</span>
              </div>

              <button
                type="button"
                disabled={placingOrder}
                onClick={handlePlaceOrder}
                className="w-full bg-[#203F2D] hover:bg-[#294B36] active:scale-[0.99] disabled:opacity-70 text-white font-medium py-4 px-6 rounded-full text-sm sm:text-base transition-all shadow-md cursor-pointer"
              >
                {placingOrder
                  ? 'Placing Your Order...'
                  : paymentMethod === 'online'
                    ? `Pay Online • ₹${grandTotal}`
                    : `Place COD Order • ₹${grandTotal}`}
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Simulated Online Payment Modal (when backend is in simulated Razorpay mode) */}
      {simulatedPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8EAE6] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8EAE6] pb-3 mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">
                  APNI CHAI PAY
                </span>
                <h3 className="font-serif text-xl font-bold text-[#203F2D]">
                  Complete Online Payment
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EAF0EA] text-[#203F2D]">
                ₹{simulatedPaymentModal.order.totalAmount}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-[#666B65] mb-4 leading-relaxed">
              Order <strong>#{simulatedPaymentModal.order.orderNumber}</strong> is initialized in test gateway mode. Confirm below to verify payment and start brewing.
            </p>

            <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E8EAE6] text-xs space-y-1 text-[#666B65] mb-6">
              <div className="flex justify-between">
                <span>Transaction Ref:</span>
                <span className="font-mono text-[#20251F]">{simulatedPaymentModal.payment?.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span>Method:</span>
                <span className="uppercase font-semibold text-[#20251F]">UPI / Card</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => handleVerifyPayment(simulatedPaymentModal.order)}
                className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 rounded-full text-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {verifyingPayment ? 'Verifying Payment...' : `Authorize & Pay ₹${simulatedPaymentModal.order.totalAmount}`}
              </button>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => setSimulatedPaymentModal(null)}
                className="w-full border border-[#E8EAE6] text-[#666B65] hover:text-[#20251F] font-medium py-2.5 rounded-full text-xs cursor-pointer"
              >
                Cancel (Keep Order Pending)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
