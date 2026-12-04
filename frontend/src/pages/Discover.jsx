import React, { useState, useEffect } from 'react';
import SectionHeading from '../components/SectionHeading';
import ProductCard from '../components/ProductCard';
import { useAuth } from '../context/useAuth';
import { allChaiProducts } from '../data/products';
import ourStoryImg from '../assets/our-story.jpg';
import heroChaiImg from '../assets/hero-chai.jpg';

/**
 * Discover & About Page for Apni Chai (/about, /discover):
 * - Editorial brand story ("Har Cup Mein Apnapan.")
 * - Live Categories from GET /api/v1/categories
 * - ML-Powered Chai Recommendations from GET /api/v1/recommendations (with curated fallback)
 * - Brewing Philosophy & Craft Pillars
 */
export default function Discover({ onNavigate, onAddToCart }) {
  const { token, isAuthenticated, user, apiBaseUrl } = useAuth();

  const [recommendations, setRecommendations] = useState(allChaiProducts.slice(0, 3));
  const [recSource, setRecSource] = useState('curated');
  const [categories, setCategories] = useState([]);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  // Load live ML recommendations & categories from backend
  useEffect(() => {
    let isMounted = true;

    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    fetch(`${apiBaseUrl}/recommendations?limit=3`, { headers })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted || !data.success || !Array.isArray(data.recommendations) || data.recommendations.length === 0) {
          return;
        }
        const mapped = data.recommendations.map((p) => {
          const localMatch = allChaiProducts.find((lp) => lp.slug === p.slug);
          return {
            id: p._id,
            slug: p.slug,
            name: p.name,
            description: p.description,
            price: p.sizes?.[0]?.price || localMatch?.price || 40,
            formattedPrice: `₹${p.sizes?.[0]?.price || localMatch?.price || 40}`,
            image: p.image || localMatch?.image || heroChaiImg,
          };
        });
        setRecommendations(mapped);
        setRecSource(data.source || 'fastapi_ml_service');
      })
      .catch(() => {});

    fetch(`${apiBaseUrl}/categories`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [apiBaseUrl, token]);

  const handleOrderClick = (product) => {
    if (onNavigate) {
      onNavigate(`/menu/${product.slug || product.id}`);
    } else if (onAddToCart) {
      onAddToCart(product);
    }
  };

  return (
    <div className="bg-white">

      {/* Hero / Brand Story Section */}
      <section className="py-12 sm:py-16 lg:py-20 border-b border-[#E8EAE6]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs text-[#666B65] mb-6" aria-label="Breadcrumb">
            <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
            <span>/</span>
            <span className="text-[#20251F] font-semibold">Discover Apni Chai</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <p className="text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-3">
                OUR CRAFT & HERITAGE
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#203F2D] leading-[1.16] tracking-tight">
                Har Cup Mein Apnapan.
              </h1>
              <p className="mt-5 text-sm sm:text-base text-[#666B65] leading-relaxed">
                Apni Chai was born from a simple belief: great chai is never rushed. We hand-crush fresh ginger root, green cardamom pods, whole cinnamon bark, and single-estate Assam CTC leaves in slow-simmered brass pots before sealing every cup in thermal-insulated flasks.
              </p>
              <p className="mt-4 text-sm sm:text-base text-[#666B65] leading-relaxed">
                Whether it is your early morning cutting chai or a saffron-infused evening kulhad, every order is brewed fresh to your personal spice, milk, and sweetness preference.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="/menu"
                  onClick={(e) => handleLink('/menu', e)}
                  className="bg-[#203F2D] hover:bg-[#294B36] text-white text-sm font-medium px-7 py-3.5 rounded-full transition-all shadow-sm"
                >
                  Explore Chai Menu
                </a>
                {isAuthenticated && (
                  <a
                    href="/profile"
                    onClick={(e) => handleLink('/profile', e)}
                    className="border border-[#203F2D] text-[#203F2D] hover:bg-[#EAF0EA]/60 text-sm font-medium px-7 py-3.5 rounded-full transition-all"
                  >
                    Set Taste Preferences
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden shadow-[0_12px_35px_rgba(32,63,45,0.08)] aspect-[4/3] bg-[#EAF0EA]">
                <img
                  src={ourStoryImg}
                  alt="Slow-simmered Indian chai preparation"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ML-Powered Personalized Recommendations */}
      <section className="py-14 sm:py-18 bg-[#FAF8F5] border-b border-[#E8EAE6]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <SectionHeading
              label={recSource === 'fastapi_ml_service' ? 'ML-POWERED FOR YOUR PALATE' : 'CURATED FOR YOU'}
              title={user?.name ? `Recommended for ${user.name.split(' ')[0]}` : 'Recommended Chai Picks'}
              description="Personalized blends matched to your spice strength, milk base, and seasonal favorites."
              centered={false}
            />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E8EAE6] text-[11px] font-semibold text-[#203F2D] self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-[#203F2D]" />
              {recSource === 'fastapi_ml_service' ? 'Live ML Engine' : 'Artisanal Selection'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendations.map((product) => (
              <ProductCard
                key={product.id || product.slug}
                product={product}
                onOrderClick={handleOrderClick}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Categories & Craft Pillars */}
      <section className="py-14 sm:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            label="THE APNI CHAI STANDARD"
            title="Three Pillars of Every Cup"
            centered
            withOrnament
            className="mb-12"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Single-Estate Assam Leaves',
                desc: 'Full-bodied second-flush leaves harvested for deep malty aroma and rich copper color.',
              },
              {
                title: 'Whole Crushed Spices',
                desc: 'Fresh ginger, green Malabar cardamom, cloves, and cinnamon ground fresh per batch.',
              },
              {
                title: 'Piping Hot Flask Delivery',
                desc: 'Thermal-insulated packaging keeps your chai at ideal sipping temperature to your door.',
              },
            ].map((pillar) => (
              <div key={pillar.title} className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-7">
                <div className="w-10 h-10 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center font-serif font-bold text-lg mb-4">
                  ✦
                </div>
                <h3 className="font-serif text-xl font-bold text-[#20251F] mb-2">{pillar.title}</h3>
                <p className="text-xs sm:text-sm text-[#666B65] leading-relaxed">{pillar.desc}</p>
              </div>
            ))}
          </div>

          {categories.length > 0 && (
            <div className="mt-14 pt-10 border-t border-[#E8EAE6]">
              <h3 className="font-serif text-2xl font-bold text-[#203F2D] mb-5 text-center">
                Explore Our Chai Categories
              </h3>
              <div className="flex flex-wrap justify-center gap-3">
                {categories.map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => handleLink('/menu')}
                    className="px-5 py-2.5 rounded-full bg-[#EAF0EA]/70 hover:bg-[#203F2D] hover:text-white text-[#203F2D] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

    </div>
  );
}
