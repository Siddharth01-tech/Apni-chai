import React from 'react';
import { useAuth } from '../context/useAuth';

/**
 * Dedicated Admin Portal Navigation Bar:
 * - Shows ONLY Apni Chai Admin branding and admin-related routes
 * - Excludes all customer links (Home, Chai Menu, Discover, My Orders, Search, Cart)
 */
export default function AdminNavbar({ onNavigate, currentPath }) {
  const { user, logout } = useAuth();

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const isDeliveryView = currentPath === '/delivery' || currentPath.startsWith('/delivery');

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E8EAE6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">

          {/* LEFT: Brand Logo + Admin Badge */}
          <button
            type="button"
            onClick={(e) => handleLink('/admin', e)}
            className="flex items-center gap-2.5 group focus:outline-none cursor-pointer"
            aria-label="Apni Chai Admin Portal"
          >
            <div className="w-9 h-9 rounded-full bg-[#203F2D] flex items-center justify-center text-white">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 11h13a4 4 0 0 1 4 4v0a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11z" />
                <path d="M17 11v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-2" />
                <path d="M2 19h17" />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-2xl text-[#20251F] tracking-tight">
                Apni Chai
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase bg-[#FAF5EB] text-[#8B6532] border border-[#E8DCC8]">
                Admin Portal
              </span>
            </div>
          </button>

          {/* CENTER: Admin-Only Navigation */}
          <nav className="hidden sm:flex items-center gap-6" aria-label="Admin navigation">
            <a
              href="/admin"
              onClick={(e) => handleLink('/admin', e)}
              className={`relative py-1 text-sm font-medium transition-colors ${
                !isDeliveryView
                  ? 'text-[#203F2D] font-semibold after:absolute after:bottom-0 after:left-0 after:w-full after:h-[2px] after:bg-[#203F2D] after:rounded-full'
                  : 'text-[#666B65] hover:text-[#203F2D]'
              }`}
            >
              Admin Dashboard
            </a>
            <a
              href="/delivery"
              onClick={(e) => handleLink('/delivery', e)}
              className={`relative py-1 text-sm font-medium transition-colors ${
                isDeliveryView
                  ? 'text-[#203F2D] font-semibold after:absolute after:bottom-0 after:left-0 after:w-full after:h-[2px] after:bg-[#203F2D] after:rounded-full'
                  : 'text-[#666B65] hover:text-[#203F2D]'
              }`}
            >
              Delivery Console
            </a>
          </nav>

          {/* RIGHT: Admin Profile Info & Sign Out */}
          <div className="flex items-center gap-3">
            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-[#20251F]">{user?.name || 'Apni Chai Admin'}</p>
              <p className="text-[11px] text-[#666B65]">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                handleLink('/login');
              }}
              className="px-4 py-2 rounded-full border border-[#FECDCA] bg-white hover:bg-[#FEECEB] text-xs font-semibold text-[#B42318] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>

        </div>
      </div>
    </header>
  );
}
