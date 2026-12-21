import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { CartProvider } from './context/CartContext';
import { useCart } from './context/useCart';
import Navbar from './components/Navbar';
import AdminNavbar from './components/AdminNavbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Menu from './pages/Menu';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Profile from './pages/Profile';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import Discover from './pages/Discover';
import AdminDashboard from './pages/AdminDashboard';
import DeliveryDashboard from './pages/DeliveryDashboard';

/**
 * Apni Chai Frontend Application:
 * - AuthProvider & CartProvider state management
 * - Routing between Home, Chai Menu (/menu), Product Details (/menu/:slug), Cart (/cart), and Profile (/profile)
 * - Dedicated Sign In / Sign Up page (/login, /signup) matching reference design
 * - Dynamic URL state synchronization (popstate support)
 * - Real-time Cart synchronization & toast feedback
 */
function MainApp() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { itemCount, addToCart } = useCart();
  const [toastMessage, setToastMessage] = useState(null);
  const [currentPath, setCurrentPath] = useState(() => {
    return typeof window !== 'undefined' ? window.location.pathname : '/';
  });

  // Sync state on browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (productOrItem) => {
    addToCart(productOrItem);
    const itemName = productOrItem?.name || productOrItem?.product?.name || 'Chai';
    const sizePart = productOrItem?.sizeLabel ? ` (${productOrItem.sizeLabel})` : '';
    setToastMessage(`Added ${itemName}${sizePart} to your order!`);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Show clean loading screen while checking saved authentication session
  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 text-[#203F2D]">
        <div className="w-12 h-12 rounded-full bg-[#EAF0EA] flex items-center justify-center animate-pulse">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 11h13a4 4 0 0 1 4 4v0a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11z" />
            <path d="M17 11v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-2" />
            <path d="M2 19h17" />
          </svg>
        </div>
        <p className="font-serif text-lg font-semibold tracking-tight">Apni Chai</p>
      </div>
    );
  }

  // Auth gate: unauthenticated visitors see Sign In / Create Account / Admin Login first
  if (!isAuthenticated) {
    const initialMode =
      currentPath === '/register' || currentPath === '/signup'
        ? 'register'
        : currentPath.startsWith('/admin')
          ? 'admin'
          : 'login';
    return <Auth initialMode={initialMode} onNavigate={navigate} />;
  }

  // Dedicated Admin-Only Shell: removes customer navbar (Home, Menu, Discover, My Orders, Cart) & footer
  if (user?.role === 'admin') {
    const isDeliveryConsole = currentPath === '/delivery' || currentPath.startsWith('/delivery');
    return (
      <div className="min-h-screen bg-white text-[#20251F] flex flex-col justify-between selection:bg-[#EAF0EA] selection:text-[#203F2D]">
        <AdminNavbar onNavigate={navigate} currentPath={isDeliveryConsole ? '/delivery' : '/admin'} />
        <main className="flex-grow">
          {isDeliveryConsole ? (
            <DeliveryDashboard onNavigate={navigate} />
          ) : (
            <AdminDashboard onNavigate={navigate} />
          )}
        </main>
        <footer className="border-t border-[#E8EAE6] bg-[#FAF8F5] py-5 text-center text-xs text-[#666B65]">
          © 2026 Apni Chai · Admin Operations Portal
        </footer>
      </div>
    );
  }

  // Explicit auth routes when already signed in as non-admin
  if (currentPath === '/login' || currentPath === '/signin') {
    return <Auth initialMode="login" onNavigate={navigate} />;
  }

  if (currentPath === '/register' || currentPath === '/signup') {
    return <Auth initialMode="register" onNavigate={navigate} />;
  }

  // Determine main body view based on route
  const renderCurrentView = () => {
    // Product Detail: /menu/:slug
    if (currentPath.startsWith('/menu/') && currentPath.length > 6) {
      const slug = currentPath.replace(/^\/menu\//, '').split('?')[0].split('#')[0];
      return (
        <ProductDetail
          slug={slug}
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      );
    }

    // Chai Menu Page: /menu
    if (currentPath === '/menu' || currentPath.startsWith('/menu')) {
      return (
        <Menu
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      );
    }

    // Shopping Cart Page: /cart
    if (currentPath === '/cart' || currentPath.startsWith('/cart')) {
      return (
        <Cart
          onNavigate={navigate}
        />
      );
    }

    // User Profile & Addresses Page: /profile
    if (currentPath === '/profile' || currentPath.startsWith('/profile')) {
      return (
        <Profile
          onNavigate={navigate}
        />
      );
    }

    // Checkout & Payment Page: /checkout
    if (currentPath === '/checkout' || currentPath.startsWith('/checkout')) {
      return (
        <Checkout
          onNavigate={navigate}
        />
      );
    }

    // Orders & Live Tracking Page: /orders
    if (currentPath === '/orders' || currentPath.startsWith('/orders')) {
      return (
        <Orders
          onNavigate={navigate}
        />
      );
    }

    // Discover / About Page: /about or /discover
    if (currentPath === '/about' || currentPath === '/discover' || currentPath.startsWith('/about')) {
      return (
        <Discover
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      );
    }

    // Admin Dashboard: /admin
    if (currentPath === '/admin' || currentPath.startsWith('/admin')) {
      return (
        <AdminDashboard
          onNavigate={navigate}
        />
      );
    }

    // Delivery Partner Console: /delivery
    if (currentPath === '/delivery' || currentPath.startsWith('/delivery')) {
      return (
        <DeliveryDashboard
          onNavigate={navigate}
        />
      );
    }

    // Legal Info Pages: /privacy and /terms
    if (currentPath === '/privacy' || currentPath === '/terms') {
      const isPrivacy = currentPath === '/privacy';
      return (
        <section className="bg-white py-14 sm:py-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532] mb-2">
              APNI CHAI POLICIES
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mb-6">
              {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
            </h1>
            <div className="space-y-4 text-sm text-[#666B65] leading-relaxed bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-6 sm:p-8">
              <p>
                {isPrivacy
                  ? 'Apni Chai collects only the information needed to brew and deliver your chai orders safely—such as your name, contact details, delivery addresses, and personalized brew preferences.'
                  : 'All chai orders on Apni Chai are freshly brewed to order. Orders can be cancelled while in placed or confirmed status. Delivery times are typically 25–35 minutes depending on distance.'}
              </p>
              <p>
                {isPrivacy
                  ? 'Passwords are encrypted with bcrypt, and payment processing uses secure Razorpay verification. We never sell or share personal customer information.'
                  : 'Online payments are verified securely before brewing begins. Cash on Delivery orders are settled upon doorstep handoff.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/menu')}
                className="mt-2 bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium px-6 py-2.5 rounded-full cursor-pointer"
              >
                Explore Chai Menu
              </button>
            </div>
          </div>
        </section>
      );
    }

    // Default: Home Page
    return (
      <Home
        onNavigate={navigate}
        onAddToCart={handleAddToCart}
      />
    );
  };

  return (
    <div className="min-h-screen bg-white text-[#20251F] flex flex-col justify-between selection:bg-[#EAF0EA] selection:text-[#203F2D]">
      {/* Toast Notification */}
      {toastMessage && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 bg-[#203F2D] text-white pl-4 pr-3 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center gap-3 text-sm font-medium animate-fadeIn"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A7D1B5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setToastMessage(null);
              navigate('/cart');
            }}
            className="ml-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            View Cart
          </button>
        </aside>
      )}

      {/* Navigation Bar */}
      <Navbar cartCount={itemCount} onNavigate={navigate} currentPath={currentPath} />

      {/* Main Page Content */}
      <main className="flex-grow">
        {renderCurrentView()}
      </main>

      {/* Dark Forest Green Footer */}
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <MainApp />
      </CartProvider>
    </AuthProvider>
  );
}
