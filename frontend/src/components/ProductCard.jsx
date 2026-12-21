import React from 'react';

/**
 * Reusable ProductCard component for Apni Chai:
 * - High quality product photograph with rounded corners
 * - Product title & short description
 * - Price in INR (e.g. ₹40)
 * - Dark forest green "Order Now" button
 */
export default function ProductCard({
  product,
  onOrderClick,
}) {
  const { name, description, formattedPrice, price, image } = product;

  const handleOpen = () => {
    if (onOrderClick) {
      onOrderClick(product);
    } else {
      window.location.href = '/menu';
    }
  };

  return (
    <article
      onClick={handleOpen}
      className="bg-white rounded-2xl border border-[#E8EAE6] p-4 flex flex-col justify-between hover:border-[#203F2D]/30 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(32,63,45,0.08)] transition-all duration-300 group cursor-pointer"
    >
      {/* Product Image */}
      <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#EAF0EA]">
        <img
          src={image}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {name.toLowerCase().includes('adrak') && (
          <div className="absolute top-2.5 right-2.5 pointer-events-none opacity-85" title="Freshly brewed steam">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round">
              <path d="M12 4v4M8 6l2.5 3M16 6l-2.5 3" />
            </svg>
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="pt-4 pb-3 flex-grow">
        <h3 className="font-serif text-lg font-bold text-[#20251F] tracking-tight group-hover:text-[#203F2D] transition-colors">
          {name}
        </h3>
        <p className="text-xs sm:text-sm text-[#666B65] mt-1.5 leading-relaxed line-clamp-2">
          {description}
        </p>
      </div>

      {/* Price & Action Button */}
      <div className="flex items-center justify-between pt-3 mt-auto border-t border-[#F2F4F0]">
        <div>
          <span className="block text-[10px] font-medium uppercase tracking-wider text-[#8A9088]">
            Starting at
          </span>
          <span className="text-base sm:text-lg font-bold text-[#20251F]">
            {formattedPrice || `₹${price}`}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpen();
          }}
          className="inline-flex items-center gap-1.5 bg-[#203F2D] hover:bg-[#294B36] active:scale-95 text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-all duration-200 cursor-pointer shadow-xs hover:shadow"
        >
          <span>Order Now</span>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-transform group-hover:translate-x-0.5"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </button>
      </div>
    </article>
  );
}
