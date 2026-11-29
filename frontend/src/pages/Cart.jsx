import React, { useState } from 'react';
import { useCart } from '../context/useCart';
import { useAuth } from '../context/useAuth';
import { allChaiProducts } from '../data/products';

/**
 * Cart Page Component for Apni Chai:
 * - Clean white editorial design system adhering to Playfair Display + Inter typography
 * - Dynamic Free Delivery Progress Bar (Free above ₹199 matching backend ordercontroller)
 * - Rich Cart Items List with customization badges (Size, Sugar, Milk, Spice)
 * - Quantity steppers with instantaneous local + backend API sync
 * - Sticky Bill Breakdown (Subtotal, Delivery Fee, 5% GST Tax, Total Amount)
 * - Special delivery instructions note
 * - Recommended Chai Pairings with quick 1-click Add action
 * - Beautiful Empty State with recommendations
 */
export default function Cart({ onNavigate }) {
  const {
    items,
    itemCount,
    subtotal,
    deliveryFee,
    tax,
    totalAmount,
    freeDeliveryThreshold,
    amountNeededForFreeDelivery,
    updateQuantity,
    removeFromCart,
    clearCart,
    addToCart,
  } = useCart();

  const { isAuthenticated, user } = useAuth();
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderPlacedSuccess, setOrderPlacedSuccess] = useState(false);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  // Recommended chais that aren't already in the cart
  const recommendedChais = allChaiProducts
    .filter((p) => !items.some((item) => item.product.slug === p.slug || item.product.id === p.id))
    .slice(0, 3);

  // Quick add from recommended
  const handleQuickAdd = (chai) => {
    addToCart({
      product: chai,
      name: chai.name,
      size: 'medium',
      sizeLabel: 'Regular (250ml)',
      quantity: 1,
      unitPrice: chai.sizes?.find((s) => s.name === 'medium')?.price || chai.price,
      customization: {
        sugar: 'Regular Sugar',
        milk: 'Dairy Milk',
        spiceLevel: 'Medium',
      },
    });
  };

  // Checkout action
  const handleProceedToCheckout = () => {
    if (!isAuthenticated) {
      if (onNavigate) {
        onNavigate('/login');
      } else {
        window.location.href = '/login';
      }
      return;
    }

    setIsCheckingOut(true);
    // Simulate or route to checkout/order flow
    setTimeout(() => {
      setIsCheckingOut(false);
      setOrderPlacedSuccess(true);
    }, 1200);
  };

  // =========================================================================
  // ORDER SUCCESS STATE
  // =========================================================================
  if (orderPlacedSuccess) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10 shadow-sm animate-fadeIn">
          <div className="w-16 h-16 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-5 shadow-2xs">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">
            ORDER RECEIVED
          </p>
          <h2 className="font-serif text-3xl font-bold text-[#203F2D] mb-3">
            Your Chai is Brewing!
          </h2>
          <p className="text-sm text-[#666B65] leading-relaxed mb-6">
            Thank you, <span className="font-semibold text-[#20251F]">{user?.name || 'Chai Lover'}</span>. Our master tea brewers are slow-simmering your order in traditional pots.
          </p>

          <div className="p-4 bg-white rounded-2xl border border-[#E8EAE6] mb-6 text-left text-xs space-y-1.5 text-[#666B65]">
            <div className="flex justify-between">
              <span>Estimated Delivery:</span>
              <span className="font-semibold text-[#20251F]">25 - 35 mins</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Address:</span>
              <span className="font-semibold text-[#20251F]">Current Location / Default</span>
            </div>
            <div className="flex justify-between">
              <span>Packaging:</span>
              <span className="text-[#203F2D] font-semibold">Thermal Insulation Flask</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                clearCart();
                setOrderPlacedSuccess(false);
                handleLink('/orders');
              }}
              className="w-full bg-[#203F2D] hover:bg-[#294B36] active:scale-95 text-white font-medium py-3 rounded-full text-sm transition-all shadow-sm cursor-pointer"
            >
              Track Order Live
            </button>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setOrderPlacedSuccess(false);
                handleLink('/menu');
              }}
              className="w-full border border-[#E8EAE6] hover:bg-[#EAF0EA]/60 text-[#20251F] font-medium py-3 rounded-full text-sm transition-all cursor-pointer"
            >
              Order More Chai
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // EMPTY CART STATE
  // =========================================================================
  if (items.length === 0) {
    return (
      <div className="bg-white min-h-[75vh] py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          
          {/* Breadcrumb */}
          <nav className="flex items-center justify-center gap-2 text-xs text-[#666B65] mb-8" aria-label="Breadcrumb">
            <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
            <span>/</span>
            <span className="text-[#20251F] font-semibold">Shopping Cart</span>
          </nav>

          {/* Steaming Cup Graphic */}
          <div className="w-24 h-24 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-6 shadow-sm">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 11h13a4 4 0 0 1 4 4v0a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11z" />
              <path d="M17 11v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-2" />
              <path d="M2 19h17" />
              <path d="M8 4c0 2 1.5 3 1.5 5" strokeWidth="1.5" />
              <path d="M12 3c0 2 1.5 3 1.5 6" strokeWidth="1.5" />
            </svg>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#203F2D] mb-3">
            Your Chai Cup is Empty
          </h1>
          <p className="text-sm sm:text-base text-[#666B65] max-w-md mx-auto mb-8 leading-relaxed">
            Nothing beats the comforting aroma of slow-simmered artisanal chai. Explore our authentic Indian brews and add a warm cup to your day.
          </p>

          <a
            href="/menu"
            onClick={(e) => handleLink('/menu', e)}
            className="inline-flex items-center gap-2 bg-[#203F2D] hover:bg-[#294B36] active:scale-95 text-white font-medium px-8 py-3.5 rounded-full text-sm sm:text-base transition-all shadow-sm group"
          >
            <span>Explore Chai Menu</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-1">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </a>

          {/* Quick Picks for empty state */}
          <div className="mt-16 pt-12 border-t border-[#E8EAE6] text-left">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#8B6532]">
                  SIGNATURE FAVORITES
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#20251F]">
                  Popular Brews to Get Started
                </h3>
              </div>
              <a
                href="/menu"
                onClick={(e) => handleLink('/menu', e)}
                className="text-xs font-semibold text-[#203F2D] hover:underline"
              >
                View Full Menu →
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {allChaiProducts.slice(0, 3).map((chai) => (
                <div
                  key={chai.id}
                  className="bg-white border border-[#E8EAE6] rounded-2xl p-4 hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#EAF0EA] mb-3">
                    <img
                      src={chai.image}
                      alt={chai.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                  <div>
                    <h4 className="font-serif font-bold text-[#20251F] text-base group-hover:text-[#203F2D] transition-colors">
                      {chai.name}
                    </h4>
                    <p className="text-xs text-[#666B65] line-clamp-2 mt-1 mb-3">
                      {chai.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E8EAE6]/60">
                    <span className="font-bold text-sm text-[#20251F]">
                      ₹{chai.price}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(chai)}
                      className="bg-[#203F2D] hover:bg-[#294B36] active:scale-90 text-white text-xs font-medium px-4 py-1.5 rounded-full transition-all cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN ACTIVE CART VIEW
  // =========================================================================
  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Breadcrumb & Page Header */}
        <div className="mb-6 sm:mb-8">
          <nav className="flex items-center gap-2 text-xs text-[#666B65] mb-3" aria-label="Breadcrumb">
            <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
            <span>/</span>
            <a href="/menu" onClick={(e) => handleLink('/menu', e)} className="hover:text-[#203F2D]">Chai Menu</a>
            <span>/</span>
            <span className="text-[#20251F] font-semibold">Shopping Cart</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E8EAE6] pb-4">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] tracking-tight">
                Your Fresh Chai Order
              </h1>
              <p className="text-xs sm:text-sm text-[#666B65] mt-1">
                Slow-simmered to perfection and packed in spill-proof thermal flasks.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#666B65]">
                {itemCount} {itemCount === 1 ? 'cup' : 'cups'} in cart
              </span>
              <span className="text-[#E8EAE6]">|</span>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-[#B42318] hover:underline cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>

        {/* Free Delivery Incentive Banner */}
        <div className="mb-8 p-4 rounded-2xl border border-[#E8EAE6] bg-[#FAF8F5]">
          <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
            <span className="font-medium text-[#20251F] flex items-center gap-1.5">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#203F2D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                <path d="M15 18H9" />
                <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                <circle cx="17" cy="18" r="2" />
                <circle cx="7" cy="18" r="2" />
              </svg>
              {subtotal >= freeDeliveryThreshold ? (
                <span className="text-[#203F2D] font-bold">
                  🎉 Congratulations! You have unlocked FREE Delivery!
                </span>
              ) : (
                <span>
                  Add <strong className="text-[#203F2D]">₹{amountNeededForFreeDelivery}</strong> more to unlock <strong className="text-[#203F2D]">FREE Delivery</strong>!
                </span>
              )}
            </span>
            <span className="text-xs text-[#666B65] hidden sm:inline">
              Free above ₹{freeDeliveryThreshold}
            </span>
          </div>

          {/* Progress Track */}
          <div className="w-full h-2 bg-[#E8EAE6] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#203F2D] transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, (subtotal / freeDeliveryThreshold) * 100)}%` }}
            />
          </div>
        </div>

        {/* Main Grid: Left Items List + Right Bill Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          
          {/* ===================================================================
              LEFT COLUMN: Cart Items & Special Instructions
              =================================================================== */}
          <div className="lg:col-span-7 space-y-4">
            
            {/* Items List */}
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item._id}
                  className="bg-white border border-[#E8EAE6] rounded-2xl p-4 sm:p-5 hover:shadow-sm transition-all"
                >
                  <div className="flex gap-4 sm:gap-5">
                    
                    {/* Item Image */}
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#EAF0EA] flex-shrink-0">
                      <img
                        src={item.product.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>

                    {/* Item Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif font-bold text-base sm:text-lg text-[#20251F] truncate">
                            {item.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {/* Size badge */}
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EAF0EA] text-[#203F2D]">
                              {item.sizeLabel || item.size}
                            </span>
                            {/* Sugar */}
                            {item.customization?.sugar && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] bg-[#FAF8F5] text-[#666B65] border border-[#E8EAE6]">
                                {item.customization.sugar}
                              </span>
                            )}
                            {/* Milk */}
                            {item.customization?.milk && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] bg-[#FAF8F5] text-[#666B65] border border-[#E8EAE6]">
                                {item.customization.milk}
                              </span>
                            )}
                            {/* Spice Level */}
                            {item.customization?.spiceLevel && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] bg-[#FAF8F5] text-[#666B65] border border-[#E8EAE6]">
                                {item.customization.spiceLevel}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Remove Button */}
                        <button
                          type="button"
                          onClick={() => removeFromCart(item._id)}
                          className="p-1.5 text-[#666B65] hover:text-[#B42318] hover:bg-[#FEECEB] rounded-lg transition-colors cursor-pointer"
                          aria-label={`Remove ${item.name}`}
                        >
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            <line x1="10" y1="11" x2="10" y2="17" />
                            <line x1="14" y1="11" x2="14" y2="17" />
                          </svg>
                        </button>
                      </div>

                      {/* Bottom Row: Price & Quantity Controls */}
                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#E8EAE6]/60">
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-base sm:text-lg text-[#20251F]">
                            ₹{item.totalPrice}
                          </span>
                          <span className="text-xs text-[#666B65]">
                            (₹{item.unitPrice} each)
                          </span>
                        </div>

                        {/* Stepper */}
                        <div className="flex items-center border border-[#E8EAE6] rounded-full overflow-hidden bg-[#FAF8F5]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item._id, item.quantity - 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#20251F] hover:bg-[#EAF0EA] active:scale-95 transition-colors cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                          </button>
                          <span className="w-8 text-center text-xs sm:text-sm font-bold text-[#20251F]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item._id, item.quantity + 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#20251F] hover:bg-[#EAF0EA] active:scale-95 transition-colors cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="12" y1="5" x2="12" y2="19" />
                              <line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Special Instructions Note */}
            <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-4 sm:p-5">
              <label htmlFor="special-instructions" className="block text-xs font-semibold text-[#20251F] uppercase tracking-wider mb-2">
                Special Brewing & Delivery Notes (Optional)
              </label>
              <textarea
                id="special-instructions"
                rows="2"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Please make it extra hot, mild sweetness, leave at the door..."
                className="w-full bg-white border border-[#E8EAE6] rounded-xl p-3 text-xs sm:text-sm text-[#20251F] placeholder:text-[#9A9890] focus:outline-none focus:border-[#203F2D] focus:ring-1 focus:ring-[#203F2D] transition-all resize-none"
              />
            </div>

            {/* Recommended Pairings in Active Cart */}
            {recommendedChais.length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#E8EAE6]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-serif font-bold text-lg text-[#20251F]">
                    You Might Also Like
                  </h3>
                  <a href="/menu" onClick={(e) => handleLink('/menu', e)} className="text-xs font-semibold text-[#203F2D] hover:underline">
                    Explore All →
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {recommendedChais.map((chai) => (
                    <div
                      key={chai.id}
                      className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl p-3 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={chai.image}
                          alt={chai.name}
                          className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                          loading="lazy"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#20251F] truncate group-hover:text-[#203F2D]">
                            {chai.name}
                          </p>
                          <p className="text-[11px] text-[#666B65]">₹{chai.price}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(chai)}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#203F2D] text-[#203F2D] hover:bg-[#203F2D] hover:text-white text-xs font-medium transition-colors cursor-pointer flex-shrink-0"
                      >
                        + Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* ===================================================================
              RIGHT COLUMN: Sticky Order Summary & Checkout
              =================================================================== */}
          <div className="lg:col-span-5 sticky top-28">
            <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-7 shadow-sm">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#20251F] border-b border-[#E8EAE6] pb-4">
                Bill Summary
              </h2>

              <div className="space-y-3.5 py-5 text-xs sm:text-sm text-[#666B65] border-b border-[#E8EAE6]">
                <div className="flex justify-between items-center">
                  <span>Item Subtotal</span>
                  <span className="font-semibold text-[#20251F]">₹{subtotal}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1">
                    <span>Delivery Fee</span>
                    <span className="text-[11px] text-[#9A9890]">(Standard)</span>
                  </span>
                  {deliveryFee === 0 ? (
                    <span className="font-bold text-[#203F2D]">FREE</span>
                  ) : (
                    <span className="font-semibold text-[#20251F]">₹{deliveryFee}</span>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1">
                    <span>Taxes & GST (5%)</span>
                  </span>
                  <span className="font-semibold text-[#20251F]">₹{tax}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1">
                    <span>Thermal Eco-Packaging</span>
                  </span>
                  <span className="font-bold text-[#203F2D]">FREE</span>
                </div>
              </div>

              {/* Total Amount Row */}
              <div className="flex justify-between items-baseline py-4">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#666B65] font-semibold block">
                    TO PAY
                  </span>
                  <span className="text-[11px] text-[#9A9890]">Inclusive of all taxes</span>
                </div>
                <span className="font-serif text-3xl font-bold text-[#203F2D]">
                  ₹{totalAmount}
                </span>
              </div>

              {/* Guest Login Promotion */}
              {!isAuthenticated && (
                <div className="mb-4 p-3 bg-[#EAF0EA]/60 border border-[#E8EAE6] rounded-xl text-xs text-[#203F2D] flex items-center justify-between gap-2">
                  <span>Sign in for saved addresses & live order tracking.</span>
                  <a
                    href="/login"
                    onClick={(e) => handleLink('/login', e)}
                    className="font-bold hover:underline flex-shrink-0"
                  >
                    Login →
                  </a>
                </div>
              )}

              {/* Checkout Action Button */}
              <button
                type="button"
                disabled={isCheckingOut}
                onClick={handleProceedToCheckout}
                className="w-full bg-[#203F2D] hover:bg-[#294B36] active:scale-[0.99] disabled:opacity-75 text-white font-medium py-4 px-6 rounded-full text-base transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer group"
              >
                {isCheckingOut ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <span>Brewing Checkout...</span>
                  </span>
                ) : (
                  <>
                    <span>Proceed to Checkout</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-white/60 mx-1" />
                    <span>₹{totalAmount}</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-1">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </>
                )}
              </button>

              {/* Trust Badges */}
              <div className="mt-6 pt-5 border-t border-[#E8EAE6]/70 grid grid-cols-3 gap-2 text-center text-[10px] text-[#666B65]">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#FAF8F5] flex items-center justify-center text-[#203F2D]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    </svg>
                  </div>
                  <span>100% Hygienic</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#FAF8F5] flex items-center justify-center text-[#203F2D]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </div>
                  <span>25 - 35 Min Delivery</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#FAF8F5] flex items-center justify-center text-[#203F2D]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                    </svg>
                  </div>
                  <span>Piping Hot</span>
                </div>
              </div>

            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
