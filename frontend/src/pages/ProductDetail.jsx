import React, { useState, useMemo, useEffect } from 'react';
import { allChaiProducts, getProductBySlugOrId } from '../data/products';
import { useAuth } from '../context/useAuth';
import { API_BASE_URL } from '../utils/api';

/**
 * ProductDetail Page Component for Apni Chai:
 * - Matches the exact layout and typography of Image 2 reference
 * - Breadcrumb navigation: Home / Chai Menu / [Product Name]
 * - Left column: High-res photography, spice badges, decoction strength indicator
 * - Right column: Signature tag, large serif heading, dynamic size selector,
 *   sugar preference, milk preference, spice level, quantity stepper & "Add to Cart • ₹[price]"
 * - Artisanal Pairings ("You May Also Like") with quick "Add +" action
 * - Seamless integration with backend Cart API (/api/v1/cart) & parent toast
 */
export default function ProductDetail({ slug, onNavigate, onAddToCart }) {
  const { user, token, isAuthenticated } = useAuth();

  // Find product from local rich dataset
  const baseProduct = useMemo(() => {
    return getProductBySlugOrId(slug);
  }, [slug]);

  const [backendMeta, setBackendMeta] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewNotice, setReviewNotice] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [mlPairings, setMlPairings] = useState(null);

  // Merge base product with backend metadata
  const product = useMemo(() => {
    return backendMeta ? { ...baseProduct, ...backendMeta } : baseProduct;
  }, [baseProduct, backendMeta]);

  // Customization selection state (supports optional query defaults from Menu filters)
  const initialQueryParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const [selectedSize, setSelectedSize] = useState(() => {
    const qSize = initialQueryParams.get('size');
    return ['small', 'medium', 'large'].includes(qSize) ? qSize : 'small';
  });
  const [selectedSugar, setSelectedSugar] = useState(
    () => initialQueryParams.get('sugar') || 'Regular Sugar'
  );
  const [selectedMilk, setSelectedMilk] = useState(
    () => initialQueryParams.get('milk') || 'Dairy Milk'
  );
  const [selectedSpice, setSelectedSpice] = useState(
    () => initialQueryParams.get('spice') || 'Medium'
  );
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);

  // Fetch live backend product data, reviews & ML pairings if available
  useEffect(() => {
    let isMounted = true;
    const fetchBackendDetail = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/products/slug/${slug}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.success && data.product && isMounted) {
          const bp = data.product;
          const mergedSizes = (baseProduct.sizes || []).map((localSize) => {
            const matched = bp.sizes?.find(
              (s) => s.name?.toLowerCase() === localSize.name.toLowerCase()
            );
            return matched ? { ...localSize, price: matched.price } : localSize;
          });

          setBackendMeta({
            backendId: bp._id,
            name: bp.name || baseProduct.name,
            description: bp.description || baseProduct.description,
            chaiType: bp.chaiType || baseProduct.chaiType,
            image: bp.image || baseProduct.image,
            sizes: mergedSizes.length > 0 ? mergedSizes : baseProduct.sizes,
            isAvailable: bp.isAvailable ?? true,
          });

          // Fetch reviews for this product
          fetch(`${API_BASE_URL}/reviews/product/${data.product._id}`)
            .then((r) => r.json())
            .then((revData) => {
              if (isMounted && revData.success && Array.isArray(revData.reviews)) {
                setReviews(revData.reviews);
              }
            })
            .catch(() => { });

          // Fetch ML pairings
          fetch(`${API_BASE_URL}/recommendations/pairings?chaiType=${encodeURIComponent(data.product.chaiType || '')}&productId=${encodeURIComponent(data.product._id)}`)
            .then((r) => r.json())
            .then((pairData) => {
              if (isMounted && pairData.success && Array.isArray(pairData.pairings) && pairData.pairings.length > 0) {
                const mapped = pairData.pairings.map((p) => {
                  const local = allChaiProducts.find((lp) => lp.slug === p.slug);
                  return {
                    ...local,
                    id: p._id,
                    slug: p.slug,
                    name: p.name,
                    description: p.description,
                    image: p.image || local?.image,
                    startingPrice: p.sizes?.[0]?.price || local?.startingPrice || 40,
                  };
                });
                setMlPairings(mapped);
              }
            })
            .catch(() => { });
        }
      } catch {
        // Continue with local rich product representation
      }
    };

    fetchBackendDetail();
    return () => {
      isMounted = false;
    };
  }, [slug, baseProduct]);

  // Calculate dynamic price based on size
  const currentSizeObj = useMemo(() => {
    const matched = product.sizes?.find((s) => s.name === selectedSize);
    return matched || product.sizes?.[0] || { price: product.startingPrice, label: 'Small', volume: '150ml' };
  }, [product, selectedSize]);

  // Calculate total price based on size and quantity
  const unitPrice = currentSizeObj.price;
  const totalPrice = unitPrice * quantity;

  // Pairings list (live ML pairings or 2 local chais fallback)
  const pairings = useMemo(() => {
    if (Array.isArray(mlPairings) && mlPairings.length > 0) {
      return mlPairings;
    }
    return allChaiProducts
      .filter((p) => p.slug !== product.slug)
      .slice(0, 2);
  }, [product.slug, mlPairings]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!product.backendId || !token) return;
    setReviewNotice(null);
    try {
      setSubmittingReview(true);
      const res = await fetch(`${API_BASE_URL}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: product.backendId,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not submit review.');
      }
      setReviews((prev) => [{ ...data.review, user: { _id: user?._id, name: user?.name || 'You' } }, ...prev]);
      setReviewComment('');
      setReviewNotice({ type: 'success', text: 'Review submitted! Thank you.' });
    } catch (err) {
      setReviewNotice({ type: 'error', text: err.message });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not delete review.');
      }
      setReviews((prev) => prev.filter((r) => r._id !== reviewId));
    } catch (err) {
      setReviewNotice({ type: 'error', text: err.message });
    }
  };

  // Add to cart handler
  const handleAddToCart = async () => {
    if (product.isAvailable === false) return;
    setIsAdding(true);
    const cartItemPayload = {
      product: {
        id: product.id,
        _id: product.backendId || product.id,
        slug: product.slug,
        chaiType: product.chaiType,
        name: product.name,
        image: product.image,
        price: unitPrice,
      },
      name: product.name,
      size: selectedSize,
      sizeLabel: currentSizeObj.label,
      volume: currentSizeObj.volume,
      quantity,
      unitPrice,
      totalPrice,
      customization: {
        sugar: selectedSugar,
        milk: selectedMilk,
        spiceLevel: selectedSpice,
      },
    };

    // Call cart handler to sync state, update badge & trigger toast
    if (onAddToCart) {
      onAddToCart(cartItemPayload);
    }

    setTimeout(() => {
      setIsAdding(false);
    }, 400);
  };

  // Quick add for pairing items
  const handleQuickAddPairing = (pairingItem) => {
    if (onAddToCart) {
      onAddToCart({
        product: pairingItem,
        name: pairingItem.name,
        size: 'small',
        quantity: 1,
        unitPrice: pairingItem.startingPrice,
        totalPrice: pairingItem.startingPrice,
        customization: {
          sugar: 'Regular Sugar',
          milk: 'Dairy Milk',
          spiceLevel: 'Medium',
        },
      });
    }
  };

  return (
    <div className="bg-white min-h-screen pb-16 pt-6 sm:pt-8 text-[#20251F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ============================================================ */}
        {/* BREADCRUMB NAVIGATION */}
        {/* ============================================================ */}
        <nav aria-label="Breadcrumb" className="mb-6 sm:mb-8 text-xs text-[#666B65] flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate ? onNavigate('/') : (window.location.href = '/')}
            className="hover:text-[#203F2D] transition-colors cursor-pointer"
          >
            Home
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate ? onNavigate('/menu') : (window.location.href = '/menu')}
            className="hover:text-[#203F2D] transition-colors cursor-pointer"
          >
            Chai Menu
          </button>
          <span>/</span>
          <span className="text-[#20251F] font-semibold">
            {product.name}
          </span>
        </nav>

        {/* ============================================================ */}
        {/* TWO-COLUMN PRODUCT HERO */}
        {/* ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start mb-16">

          {/* ---------------------------------------------------------- */}
          {/* LEFT COLUMN: PHOTOGRAPHY & DECOCTION STRENGTH */}
          {/* ---------------------------------------------------------- */}
          <div className="lg:col-span-6 flex flex-col gap-4">

            {/* Main Product Image Card */}
            <div className="relative aspect-[4/3] sm:aspect-[1.15/1] w-full rounded-2xl overflow-hidden bg-[#EAF0EA] border border-[#E8EAE6] shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-full object-cover"
                loading="eager"
              />

              {/* Badges on Bottom Left of Image */}
              <div className="absolute bottom-3.5 left-3.5 flex flex-wrap gap-2">
                {product.badges?.map((badge, idx) => (
                  <span
                    key={idx}
                    className="bg-white/95 backdrop-blur-xs text-[#203F2D] text-[10px] sm:text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs border border-[#E8EAE6]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>

            {/* Decoction Strength Card */}
            <div className="bg-white rounded-2xl border border-[#E8EAE6] p-4 sm:p-5 flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center flex-shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2c1.5 2.5 3 4.5 3 7a6 6 0 1 1-12 0c0-2.5 1.5-4.5 3-7 1 1.5 2 2.5 3 3 1-.5 2-1.5 3-3Z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#20251F] uppercase tracking-wider">
                    Decoction Strength
                  </h4>
                  <p className="text-xs text-[#666B65] mt-0.5 font-medium">
                    {product.decoctionName || 'Signature Kadak Assam Leaf Base'}
                  </p>
                </div>
              </div>

              {/* 3-Dot Decoction Indicator */}
              <div className="flex items-center gap-1.5" aria-label={`Decoction strength ${product.decoctionStrength || 3} of 3`}>
                {[1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className={`w-2.5 h-2.5 rounded-full ${dot <= (product.decoctionStrength || 3)
                        ? 'bg-[#8B6532]'
                        : 'bg-[#D9DFD7]'
                      }`}
                  />
                ))}
              </div>
            </div>

          </div>

          {/* ---------------------------------------------------------- */}
          {/* RIGHT COLUMN: PRODUCT INFO & CUSTOMIZATIONS */}
          {/* ---------------------------------------------------------- */}
          <div className="lg:col-span-6 flex flex-col gap-6 bg-transparent">

            {/* Tagline & Freshly Simmered Status */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#666B65] tracking-widest uppercase">
                {product.tagline || 'SIGNATURE CHAI'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#203F2D] bg-[#EAF0EA] px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#203F2D] animate-pulse" />
                <span>Freshly Simmered</span>
              </span>
            </div>

            {/* Product Title */}
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1C2A1E] tracking-tight leading-tight">
                {product.name}
              </h1>

              {/* Dynamic Price Display */}
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#1C2A1E]">
                  ₹{unitPrice}
                </span>
                <span className="text-xs text-[#666B65] font-normal">
                  onwards
                </span>
              </div>

              {/* Long / Short Description */}
              <p className="mt-3 text-sm text-[#666B65] leading-relaxed">
                {product.longDescription || product.description}
              </p>
            </div>

            {/* 1. Cup Size Selector */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#20251F] uppercase tracking-wider">
                  Cup Size
                </span>
                <span className="text-xs text-[#666B65] font-medium">
                  {currentSizeObj.label} ({currentSizeObj.volume})
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {product.sizes?.map((sizeItem) => {
                  const isSelected = selectedSize === sizeItem.name;
                  return (
                    <button
                      key={sizeItem.name}
                      type="button"
                      onClick={() => setSelectedSize(sizeItem.name)}
                      className={`py-3 px-3 rounded-xl text-center transition-all cursor-pointer border ${isSelected
                          ? 'bg-[#203F2D] text-white border-[#203F2D] shadow-sm font-semibold'
                          : 'bg-[#F2F4F0] text-[#20251F] border-transparent hover:bg-[#EAF0EA]'
                        }`}
                    >
                      <div className="text-xs font-semibold">
                        {sizeItem.label}
                      </div>
                      <div className={`text-xs mt-0.5 ${isSelected ? 'text-white/90' : 'text-[#666B65]'}`}>
                        ₹{sizeItem.price}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Sugar Preference */}
            <div>
              <span className="block text-xs font-bold text-[#20251F] uppercase tracking-wider mb-2">
                Sugar Preference
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {['No Sugar', 'Less Sugar', 'Regular Sugar'].map((opt) => {
                  const isSelected = selectedSugar === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedSugar(opt)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium transition-all text-center cursor-pointer border ${isSelected
                          ? 'bg-[#203F2D] text-white border-[#203F2D] font-semibold'
                          : 'bg-[#F2F4F0] text-[#20251F] border-transparent hover:bg-[#EAF0EA]'
                        }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Milk Preference */}
            <div>
              <span className="block text-xs font-bold text-[#20251F] uppercase tracking-wider mb-2">
                Milk Preference
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {['Dairy Milk', 'Oat Milk', 'Almond Milk'].map((opt) => {
                  const isSelected = selectedMilk === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedMilk(opt)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium transition-all text-center cursor-pointer border ${isSelected
                          ? 'bg-[#203F2D] text-white border-[#203F2D] font-semibold'
                          : 'bg-[#F2F4F0] text-[#20251F] border-transparent hover:bg-[#EAF0EA]'
                        }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Spice Level */}
            <div>
              <span className="block text-xs font-bold text-[#20251F] uppercase tracking-wider mb-2">
                Spice Level
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {['Mild', 'Medium', 'Strong'].map((opt) => {
                  const isSelected = selectedSpice === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedSpice(opt)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium transition-all text-center cursor-pointer border ${isSelected
                          ? 'bg-[#203F2D] text-white border-[#203F2D] font-semibold'
                          : 'bg-[#F2F4F0] text-[#20251F] border-transparent hover:bg-[#EAF0EA]'
                        }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Quantity & Add to Cart Button Row */}
            <div className="pt-2 flex items-center gap-3">
              {/* Quantity Counter Pill */}
              <div className="flex items-center border border-[#D9DFD7] rounded-xl bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 flex items-center justify-center text-[#20251F] hover:bg-[#F2F4F0] rounded-lg transition-colors font-bold cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#20251F]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-9 h-9 flex items-center justify-center text-[#20251F] hover:bg-[#F2F4F0] rounded-lg transition-colors font-bold cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              {/* Add to Cart CTA */}
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isAdding || product.isAvailable === false}
                className="flex-1 bg-[#203F2D] hover:bg-[#294B36] disabled:opacity-60 active:scale-[0.99] text-white text-sm font-semibold py-3.5 px-6 rounded-xl transition-all duration-200 shadow-sm hover:shadow cursor-pointer flex items-center justify-center gap-2"
              >
                {product.isAvailable === false ? (
                  <span>Currently Unavailable</span>
                ) : isAdding ? (
                  <span>Adding to Cart...</span>
                ) : (
                  <span>Add to Cart • ₹{totalPrice}</span>
                )}
              </button>
            </div>

            {/* Subtext Note */}
            <div className="flex items-center gap-2 text-xs text-[#666B65]">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
              </svg>
              <span>Freshly prepared after you order.</span>
            </div>

          </div>
        </div>

        {/* ============================================================ */}
        {/* ARTISANAL PAIRINGS: "You May Also Like" */}
        {/* ============================================================ */}
        <section className="pt-10 border-t border-[#E8EAE6]">
          {/* Section Header */}
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="text-[11px] font-bold text-[#666B65] tracking-widest uppercase block mb-1">
                ARTISANAL PAIRINGS
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1C2A1E]">
                You May Also Like
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate ? onNavigate('/menu') : (window.location.href = '/menu')}
              className="text-xs font-semibold text-[#203F2D] hover:text-[#294B36] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View all brews</span>
              <span>→</span>
            </button>
          </div>

          {/* Pairings Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {pairings.map((pairingItem) => (
              <div
                key={pairingItem.id}
                className="bg-white rounded-2xl border border-[#E8EAE6] p-4 flex items-center justify-between gap-4 hover:shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-all group"
              >
                {/* Thumbnail & Info */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div
                    onClick={() => onNavigate ? onNavigate(`/menu/${pairingItem.slug}`) : (window.location.href = `/menu/${pairingItem.slug}`)}
                    className="w-20 h-20 rounded-xl overflow-hidden bg-[#EAF0EA] flex-shrink-0 cursor-pointer"
                  >
                    <img
                      src={pairingItem.image}
                      alt={pairingItem.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3
                      onClick={() => onNavigate ? onNavigate(`/menu/${pairingItem.slug}`) : (window.location.href = `/menu/${pairingItem.slug}`)}
                      className="font-serif text-base font-bold text-[#20251F] group-hover:text-[#203F2D] transition-colors truncate cursor-pointer"
                    >
                      {pairingItem.name}
                    </h3>
                    <p className="text-xs text-[#666B65] line-clamp-1 mt-0.5">
                      {pairingItem.description}
                    </p>
                    <div className="mt-2 text-[11px] font-medium text-[#8B6532] bg-[#FAF5EB] inline-block px-2 py-0.5 rounded">
                      {pairingItem.pairingTag || 'Spiced Decoction'}
                    </div>
                  </div>
                </div>

                {/* Price & Add Button */}
                <div className="flex flex-col items-end gap-2 flex-shrink-0 pl-2">
                  <span className="text-sm font-bold text-[#20251F]">
                    ₹{pairingItem.startingPrice}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickAddPairing(pairingItem)}
                    className="bg-[#F2F4F0] hover:bg-[#203F2D] hover:text-white text-[#20251F] text-xs font-semibold px-3 py-1.5 rounded-full transition-all duration-200 cursor-pointer"
                  >
                    Add +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================ */}
        {/* CUSTOMER REVIEWS SECTION */}
        {/* ============================================================ */}
        <section className="mt-12 pt-10 border-t border-[#E8EAE6]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
            <div>
              <span className="text-[11px] font-bold text-[#666B65] tracking-widest uppercase block mb-1">
                TASTE &amp; FEEDBACK
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1C2A1E]">
                Customer Reviews ({reviews.length})
              </h2>
            </div>
          </div>

          {reviewNotice && (
            <div className={`mb-5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm ${reviewNotice.type === 'success'
                ? 'bg-[#EDF7EE] border-[#CDE9D0] text-[#1D6329]'
                : 'bg-[#FEECEB] border-[#FECDCA] text-[#B42318]'
              }`}>
              {reviewNotice.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Write a Review Card */}
            <div className="lg:col-span-5 bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-5">
              <h3 className="font-serif text-lg font-bold text-[#20251F] mb-2">Share Your Sip</h3>
              {!isAuthenticated ? (
                <p className="text-xs text-[#666B65]">
                  Please{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate ? onNavigate('/login') : (window.location.href = '/login')}
                    className="font-semibold text-[#203F2D] underline cursor-pointer"
                  >
                    sign in
                  </button>{' '}
                  to leave a review for {product.name}.
                </p>
              ) : !product.backendId ? (
                <p className="text-xs text-[#666B65]">
                  Reviews sync automatically once this chai is published in the backend product catalog.
                </p>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`text-xl cursor-pointer ${star <= reviewRating ? 'text-[#8B6532]' : 'text-[#D9DFD7]'
                          }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows="3"
                    required
                    minLength={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={`How was your ${product.name}?`}
                    className="w-full bg-white border border-[#E8EAE6] rounded-xl p-3 text-xs sm:text-sm focus:outline-none focus:border-[#203F2D]"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium px-5 py-2.5 rounded-full cursor-pointer disabled:opacity-60"
                  >
                    {submittingReview ? 'Posting...' : 'Post Review'}
                  </button>
                </form>
              )}
            </div>

            {/* Reviews List */}
            <div className="lg:col-span-7 space-y-3">
              {reviews.length === 0 ? (
                <div className="bg-white border border-[#E8EAE6] rounded-2xl p-6 text-center text-xs sm:text-sm text-[#666B65]">
                  No reviews yet. Be the first to review {product.name}!
                </div>
              ) : (
                reviews.map((rev) => {
                  const canDelete = isAuthenticated && (rev.user?._id === user?._id || user?.role === 'admin');
                  return (
                    <div key={rev._id} className="bg-white border border-[#E8EAE6] rounded-2xl p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#20251F]">
                            {rev.user?.name || 'Chai Lover'}
                          </span>
                          {rev.isVerifiedPurchase && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAF0EA] text-[#203F2D]">
                              Verified Purchase
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-[#8B6532]">
                          {'★'.repeat(rev.rating)}
                        </span>
                      </div>
                      {rev.title && <p className="text-xs font-bold text-[#20251F] mb-1">{rev.title}</p>}
                      <p className="text-xs sm:text-sm text-[#666B65] leading-relaxed">{rev.comment}</p>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev._id)}
                          className="mt-2 text-[11px] font-medium text-[#B42318] hover:underline cursor-pointer"
                        >
                          Delete Review
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
