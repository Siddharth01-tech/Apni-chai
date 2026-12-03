import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';

const CHAI_TYPE_OPTIONS = [
  { value: 'masala', label: 'Classic Masala' },
  { value: 'ginger', label: 'Adrak (Ginger)' },
  { value: 'elaichi', label: 'Elaichi (Cardamom)' },
  { value: 'kesar', label: 'Kesar (Saffron)' },
  { value: 'kulhad', label: 'Kulhad Chai' },
  { value: 'cutting', label: 'Cutting Chai' },
];

const SIZE_OPTIONS = [
  { value: 'small', label: 'Cutting', sub: '150ml' },
  { value: 'medium', label: 'Regular', sub: '250ml' },
  { value: 'large', label: 'Kulhad', sub: '350ml' },
];

const SUGAR_OPTIONS = [
  { value: 'no-sugar', label: 'No Sugar' },
  { value: 'less-sugar', label: 'Less Sugar' },
  { value: 'regular', label: 'Regular Sugar' },
];

const MILK_OPTIONS = [
  { value: 'dairy', label: 'Dairy Milk' },
  { value: 'oat', label: 'Oat Milk' },
  { value: 'almond', label: 'Almond Milk' },
];

const SPICE_OPTIONS = [
  { value: 'mild', label: 'Mild Spice' },
  { value: 'medium', label: 'Medium Spice' },
  { value: 'strong', label: 'Strong Kadak' },
];

const ADDRESS_LABEL_PRESETS = ['Home', 'Work', 'Other'];

const EMPTY_ADDRESS_FORM = {
  label: 'Home',
  fullName: '',
  phone: '',
  houseNumber: '',
  street: '',
  area: '',
  city: '',
  state: '',
  pinCode: '',
  isDefault: false,
};

/**
 * User Profile & Account Management Page for Apni Chai:
 * - Clean white editorial design matching Home, Menu, and Cart pages
 * - Connects to all /api/v1/users/* endpoints:
 *   - GET / PUT /profile
 *   - PUT /preferences
 *   - GET / POST / PUT / DELETE / PATCH /address
 *   - PUT /change-password
 *   - DELETE /account
 */
export default function Profile({ onNavigate }) {
  const { user, token, isAuthenticated, loading: authLoading, logout, updateUser, apiBaseUrl } = useAuth();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'addresses' | 'preferences' | 'security'
  const [profileLoading, setProfileLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  // Personal info state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS_FORM);
  const [savingAddress, setSavingAddress] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState(null);

  // Preferences state
  const [preferences, setPreferences] = useState({
    favoriteChaiTypes: user?.preferences?.favoriteChaiTypes || [],
    preferredSize: user?.preferences?.preferredSize || 'medium',
    sugarPreference: user?.preferences?.sugarPreference || 'regular',
    milkPreference: user?.preferences?.milkPreference || 'dairy',
    spicePreference: user?.preferences?.spicePreference || 'medium',
  });
  const [savingPreferences, setSavingPreferences] = useState(false);

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Account deactivation state
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const handleLink = (path, e) => {
    if (e) e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const showNotice = useCallback((type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  // Fetch fresh profile data from backend on mount when authenticated
  useEffect(() => {
    let isMounted = true;
    if (!isAuthenticated || !token) return;

    setProfileLoading(true);
    fetch(`${apiBaseUrl}/users/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && data.user) {
          updateUser(data.user);
          setName(data.user.name || '');
          setPhone(data.user.phone || '');
          setAddresses(Array.isArray(data.user.addresses) ? data.user.addresses : []);
          setPreferences({
            favoriteChaiTypes: data.user.preferences?.favoriteChaiTypes || [],
            preferredSize: data.user.preferences?.preferredSize || 'medium',
            sugarPreference: data.user.preferences?.sugarPreference || 'regular',
            milkPreference: data.user.preferences?.milkPreference || 'dairy',
            spicePreference: data.user.preferences?.spicePreference || 'medium',
          });
        }
      })
      .catch((err) => {
        console.warn('Failed to load profile from server:', err.message);
      })
      .finally(() => {
        if (isMounted) setProfileLoading(false);
      });

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, token, apiBaseUrl]);

  // Switch tabs cleanly
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setFeedback(null);
  };

  // ---------------------------------------------------------------------------
  // 1. UPDATE PROFILE HANDLER
  // ---------------------------------------------------------------------------
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      showNotice('error', 'Name must be between 2 and 60 characters.');
      return;
    }

    try {
      setSavingProfile(true);
      const res = await fetch(`${apiBaseUrl}/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update profile.');
      }

      if (data.user) {
        updateUser(data.user);
      }
      showNotice('success', data.message || 'Profile updated successfully.');
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 2. ADDRESS CRUD HANDLERS
  // ---------------------------------------------------------------------------
  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddressForm({
      ...EMPTY_ADDRESS_FORM,
      fullName: user?.name || '',
      phone: user?.phone || '',
      isDefault: addresses.length === 0,
    });
    setShowAddressForm(true);
  };

  const openEditAddressForm = (addr) => {
    setEditingAddressId(addr._id);
    setAddressForm({
      label: addr.label || 'Home',
      fullName: addr.fullName || '',
      phone: addr.phone || '',
      houseNumber: addr.houseNumber || '',
      street: addr.street || '',
      area: addr.area || '',
      city: addr.city || '',
      state: addr.state || '',
      pinCode: addr.pinCode || '',
      isDefault: Boolean(addr.isDefault),
    });
    setShowAddressForm(true);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const { fullName, phone: addrPhone, houseNumber, street, city, state, pinCode } = addressForm;
    if (!fullName.trim() || !addrPhone.trim() || !houseNumber.trim() || !street.trim() || !city.trim() || !state.trim() || !pinCode.trim()) {
      showNotice('error', 'Please fill in all required address fields.');
      return;
    }

    try {
      setSavingAddress(true);
      const isEdit = Boolean(editingAddressId);
      const endpoint = isEdit
        ? `${apiBaseUrl}/users/address/${editingAddressId}`
        : `${apiBaseUrl}/users/address`;

      const res = await fetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(addressForm),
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

      setShowAddressForm(false);
      setEditingAddressId(null);
      setAddressForm(EMPTY_ADDRESS_FORM);
      showNotice('success', data.message || (isEdit ? 'Address updated.' : 'Address added.'));
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addressId) => {
    try {
      const res = await fetch(`${apiBaseUrl}/users/address/${addressId}/default`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to set default address.');
      }
      if (Array.isArray(data.addresses)) {
        setAddresses(data.addresses);
        if (user) {
          updateUser({ ...user, addresses: data.addresses });
        }
      }
      showNotice('success', data.message || 'Default delivery address updated.');
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      setDeletingAddressId(addressId);
      const res = await fetch(`${apiBaseUrl}/users/address/${addressId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete address.');
      }
      if (Array.isArray(data.addresses)) {
        setAddresses(data.addresses);
        if (user) {
          updateUser({ ...user, addresses: data.addresses });
        }
      }
      showNotice('success', data.message || 'Address removed.');
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setDeletingAddressId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // 3. CHAI PREFERENCES HANDLER
  // ---------------------------------------------------------------------------
  const toggleFavoriteChaiType = (typeVal) => {
    setPreferences((prev) => {
      const exists = prev.favoriteChaiTypes.includes(typeVal);
      return {
        ...prev,
        favoriteChaiTypes: exists
          ? prev.favoriteChaiTypes.filter((t) => t !== typeVal)
          : [...prev.favoriteChaiTypes, typeVal],
      };
    });
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setFeedback(null);

    try {
      setSavingPreferences(true);
      const res = await fetch(`${apiBaseUrl}/users/preferences`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(preferences),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save chai preferences.');
      }

      if (data.preferences && user) {
        updateUser({ ...user, preferences: data.preferences });
      }
      showNotice('success', data.message || 'Chai preferences updated successfully.');
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSavingPreferences(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 4. CHANGE PASSWORD & DEACTIVATE ACCOUNT HANDLERS
  // ---------------------------------------------------------------------------
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword || !newPassword) {
      showNotice('error', 'Please fill in both current and new password.');
      return;
    }
    if (newPassword.length < 6) {
      showNotice('error', 'New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showNotice('error', 'New passwords do not match.');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await fetch(`${apiBaseUrl}/users/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to change password.');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showNotice('success', data.message || 'Password changed successfully.');
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeactivateAccount = async () => {
    try {
      setDeactivating(true);
      const res = await fetch(`${apiBaseUrl}/users/account`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to deactivate account.');
      }
      await logout();
      handleLink('/');
    } catch (err) {
      showNotice('error', err.message);
      setDeactivating(false);
    }
  };

  // ---------------------------------------------------------------------------
  // UNAUTHENTICATED GUARD
  // ---------------------------------------------------------------------------
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">
            MY ACCOUNT
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#203F2D] mb-3">
            Sign In to View Profile
          </h1>
          <p className="text-sm text-[#666B65] leading-relaxed mb-7">
            Manage your personal details, saved delivery addresses, and personalized chai taste preferences.
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => handleLink('/login')}
              className="w-full bg-[#203F2D] hover:bg-[#294B36] active:scale-95 text-white font-medium py-3.5 rounded-full text-sm transition-all shadow-sm cursor-pointer"
            >
              Sign In / Create Account
            </button>
            <button
              type="button"
              onClick={() => handleLink('/menu')}
              className="w-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/50 text-[#20251F] font-medium py-3 rounded-full text-sm transition-all cursor-pointer"
            >
              Explore Chai Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : null;

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-[#666B65] mb-4" aria-label="Breadcrumb">
          <a href="/" onClick={(e) => handleLink('/', e)} className="hover:text-[#203F2D]">Home</a>
          <span>/</span>
          <span className="text-[#20251F] font-semibold">Profile & Addresses</span>
        </nav>

        {/* Top User Hero Strip */}
        <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-6 sm:p-8 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#203F2D] text-white flex items-center justify-center font-serif text-2xl sm:text-3xl font-bold shadow-sm flex-shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#20251F] truncate">
                  {user?.name || 'Chai Lover'}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                  user?.role === 'admin'
                    ? 'bg-[#8B6532]/15 text-[#8B6532] border border-[#8B6532]/30'
                    : 'bg-[#EAF0EA] text-[#203F2D]'
                }`}>
                  {user?.role === 'admin' ? 'Admin' : 'Customer'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#666B65] mt-1 truncate">
                {user?.email}
                {user?.phone ? ` • ${user.phone}` : ''}
              </p>
              {memberSince && (
                <p className="text-[11px] text-[#8A9088] mt-1">
                  Member since {memberSince} • {addresses.length} saved {addresses.length === 1 ? 'address' : 'addresses'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleLink('/orders')}
              className="px-5 py-2.5 rounded-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-xs sm:text-sm font-medium text-[#20251F] transition-colors cursor-pointer"
            >
              View My Orders
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                handleLink('/');
              }}
              className="px-5 py-2.5 rounded-full border border-[#FECDCA] bg-white hover:bg-[#FEECEB] text-xs sm:text-sm font-medium text-[#B42318] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`mb-6 px-4 py-3 rounded-2xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#EDF7EE] border-[#CDE9D0] text-[#1D6329]'
                : 'bg-[#FEECEB] border-[#FECDCA] text-[#B42318]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === 'success' ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              )}
              <span className="font-medium">{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* Main 2-Column Account Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* LEFT SIDEBAR NAVIGATION */}
          <aside className="lg:col-span-3">
            <div className="bg-white border border-[#E8EAE6] rounded-2xl p-2 flex lg:flex-col gap-1.5 overflow-x-auto">
              {[
                {
                  id: 'profile',
                  label: 'Personal Info',
                  icon: (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  ),
                },
                {
                  id: 'addresses',
                  label: `Addresses (${addresses.length})`,
                  icon: (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  ),
                },
                {
                  id: 'preferences',
                  label: 'Chai Preferences',
                  icon: (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                      <line x1="6" y1="2" x2="6" y2="4" />
                      <line x1="10" y1="2" x2="10" y2="4" />
                    </svg>
                  ),
                },
                {
                  id: 'security',
                  label: 'Security & Account',
                  icon: (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  ),
                },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabChange(tab.id)}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#203F2D] text-white shadow-2xs'
                        : 'text-[#20251F] hover:bg-[#EAF0EA]/60 hover:text-[#203F2D]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* RIGHT CONTENT PANEL */}
          <div className="lg:col-span-9">

            {profileLoading && (
              <div className="mb-4 text-xs text-[#666B65] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#203F2D] animate-pulse" />
                <span>Syncing latest profile details...</span>
              </div>
            )}

            {/* ===============================================================
                TAB 1: PERSONAL INFO
                =============================================================== */}
            {activeTab === 'profile' && (
              <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-8">
                <div className="border-b border-[#E8EAE6] pb-4 mb-6">
                  <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
                    ACCOUNT DETAILS
                  </p>
                  <h2 className="font-serif text-2xl font-bold text-[#203F2D] mt-1">
                    Personal Information
                  </h2>
                  <p className="text-xs sm:text-sm text-[#666B65] mt-1">
                    Keep your name and phone number up to date for seamless delivery coordination.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-5 max-w-xl">
                  <div>
                    <label htmlFor="profile-name" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                      FULL NAME
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your Full Name"
                      className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#20251F] focus:outline-none focus:bg-white focus:border-[#203F2D] focus:ring-1 focus:ring-[#203F2D] transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-email" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                      EMAIL ADDRESS
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={user?.email || ''}
                      disabled
                      className="w-full bg-[#F2F4F0] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#666B65] cursor-not-allowed"
                    />
                    <p className="text-[11px] text-[#8A9088] mt-1">
                      Your primary email is linked to your orders and receipts.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="profile-phone" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                      PHONE NUMBER
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#20251F] focus:outline-none focus:bg-white focus:border-[#203F2D] focus:ring-1 focus:ring-[#203F2D] transition-all"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="bg-[#203F2D] hover:bg-[#294B36] active:scale-[0.99] disabled:opacity-70 text-white text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer"
                    >
                      {savingProfile ? 'Saving Changes...' : 'Save Personal Info'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* ===============================================================
                TAB 2: DELIVERY ADDRESSES
                =============================================================== */}
            {activeTab === 'addresses' && (
              <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8EAE6] pb-4 mb-6">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
                      DELIVERY BOOK
                    </p>
                    <h2 className="font-serif text-2xl font-bold text-[#203F2D] mt-1">
                      Saved Delivery Addresses
                    </h2>
                    <p className="text-xs sm:text-sm text-[#666B65] mt-1">
                      Add home, office, or studio addresses for quick chai doorstep delivery.
                    </p>
                  </div>

                  {!showAddressForm && (
                    <button
                      type="button"
                      onClick={openNewAddressForm}
                      className="inline-flex items-center justify-center gap-2 bg-[#203F2D] hover:bg-[#294B36] active:scale-95 text-white text-xs sm:text-sm font-medium px-5 py-2.5 rounded-full transition-all shadow-sm cursor-pointer self-start sm:self-auto"
                    >
                      <span>+ Add New Address</span>
                    </button>
                  )}
                </div>

                {/* Add / Edit Address Form */}
                {showAddressForm && (
                  <form
                    onSubmit={handleSaveAddress}
                    className="mb-8 bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-serif text-lg font-bold text-[#20251F]">
                        {editingAddressId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddressForm(false);
                          setEditingAddressId(null);
                        }}
                        className="text-xs font-medium text-[#666B65] hover:text-[#20251F] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Label Presets */}
                    <div>
                      <span className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2">
                        ADDRESS LABEL
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {ADDRESS_LABEL_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAddressForm((prev) => ({ ...prev, label: preset }))}
                            className={`px-4 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                              addressForm.label === preset
                                ? 'bg-[#203F2D] text-white border-[#203F2D]'
                                : 'bg-white text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                        <input
                          type="text"
                          value={addressForm.label}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, label: e.target.value }))}
                          placeholder="Custom label"
                          className="bg-white border border-[#E8EAE6] rounded-full px-3.5 py-1.5 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D] w-32"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          RECIPIENT NAME *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.fullName}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, fullName: e.target.value }))}
                          placeholder="Full Name"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          PHONE NUMBER *
                        </label>
                        <input
                          type="tel"
                          required
                          value={addressForm.phone}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, phone: e.target.value }))}
                          placeholder="+91 98765 43210"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          HOUSE / FLAT / BUILDING NO. *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.houseNumber}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, houseNumber: e.target.value }))}
                          placeholder="e.g. Flat 302, Green Residency"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          STREET / ROAD *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.street}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, street: e.target.value }))}
                          placeholder="e.g. MG Road"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          AREA / LANDMARK
                        </label>
                        <input
                          type="text"
                          value={addressForm.area}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, area: e.target.value }))}
                          placeholder="Near Central Park"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          CITY *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.city}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, city: e.target.value }))}
                          placeholder="Jaipur"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          STATE *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.state}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, state: e.target.value }))}
                          placeholder="Rajasthan"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                      <div>
                        <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1">
                          PIN CODE *
                        </label>
                        <input
                          type="text"
                          required
                          value={addressForm.pinCode}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, pinCode: e.target.value }))}
                          placeholder="302001"
                          className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                        />
                      </div>

                      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#20251F] cursor-pointer pt-4 sm:pt-5">
                        <input
                          type="checkbox"
                          checked={addressForm.isDefault}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, isDefault: e.target.checked }))}
                          className="w-4 h-4 rounded accent-[#203F2D]"
                        />
                        <span>Set as default delivery address</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={savingAddress}
                        className="bg-[#203F2D] hover:bg-[#294B36] disabled:opacity-70 text-white text-sm font-medium px-6 py-2.5 rounded-full transition-all shadow-sm cursor-pointer"
                      >
                        {savingAddress ? 'Saving...' : editingAddressId ? 'Update Address' : 'Save Address'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddressForm(false);
                          setEditingAddressId(null);
                        }}
                        className="px-5 py-2.5 rounded-full border border-[#E8EAE6] bg-white text-xs sm:text-sm font-medium text-[#666B65] hover:text-[#20251F] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Saved Addresses Grid */}
                {addresses.length === 0 ? (
                  <div className="text-center py-12 px-4 bg-[#FAF8F5] rounded-2xl border border-dashed border-[#D9DFD7]">
                    <div className="w-12 h-12 rounded-full bg-[#EAF0EA] text-[#203F2D] flex items-center justify-center mx-auto mb-3">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    </div>
                    <h3 className="font-serif text-lg font-bold text-[#20251F] mb-1">
                      No Saved Addresses Yet
                    </h3>
                    <p className="text-xs sm:text-sm text-[#666B65] max-w-sm mx-auto mb-5">
                      Save your home or workplace address so your hot chai reaches you faster.
                    </p>
                    {!showAddressForm && (
                      <button
                        type="button"
                        onClick={openNewAddressForm}
                        className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs sm:text-sm font-medium px-6 py-2.5 rounded-full transition-all cursor-pointer"
                      >
                        + Add Delivery Address
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((addr) => (
                      <div
                        key={addr._id}
                        className={`rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                          addr.isDefault
                            ? 'bg-[#FAF8F5] border-[#203F2D] shadow-2xs'
                            : 'bg-white border-[#E8EAE6] hover:border-[#D9DFD7]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#EAF0EA] text-[#203F2D]">
                              {addr.label || 'Home'}
                            </span>
                            {addr.isDefault && (
                              <span className="text-[11px] font-semibold text-[#203F2D] flex items-center gap-1">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                Default
                              </span>
                            )}
                          </div>

                          <p className="font-semibold text-sm text-[#20251F]">{addr.fullName}</p>
                          <p className="text-xs text-[#666B65] mt-1 leading-relaxed">
                            {addr.houseNumber}, {addr.street}
                            {addr.area ? `, ${addr.area}` : ''}
                            <br />
                            {addr.city}, {addr.state} - {addr.pinCode}
                          </p>
                          <p className="text-xs text-[#20251F] font-medium mt-2">
                            Phone: {addr.phone}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mt-4 pt-3 border-t border-[#E8EAE6]/70 text-xs">
                          {!addr.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultAddress(addr._id)}
                              className="font-semibold text-[#203F2D] hover:underline cursor-pointer"
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditAddressForm(addr)}
                            className="font-medium text-[#666B65] hover:text-[#20251F] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingAddressId === addr._id}
                            onClick={() => handleDeleteAddress(addr._id)}
                            className="font-medium text-[#B42318] hover:underline ml-auto cursor-pointer disabled:opacity-50"
                          >
                            {deletingAddressId === addr._id ? 'Removing...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ===============================================================
                TAB 3: CHAI PREFERENCES
                =============================================================== */}
            {activeTab === 'preferences' && (
              <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-8">
                <div className="border-b border-[#E8EAE6] pb-4 mb-6">
                  <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
                    PERSONALIZED BREW PROFILE
                  </p>
                  <h2 className="font-serif text-2xl font-bold text-[#203F2D] mt-1">
                    Your Chai Preferences
                  </h2>
                  <p className="text-xs sm:text-sm text-[#666B65] mt-1">
                    Tell us how you take your chai — our ML recommendations and defaults adapt to your palate.
                  </p>
                </div>

                <form onSubmit={handleSavePreferences} className="space-y-6">
                  {/* Favorite Chai Types */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2.5">
                      FAVORITE CHAI BLENDS (SELECT ANY)
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {CHAI_TYPE_OPTIONS.map((opt) => {
                        const selected = preferences.favoriteChaiTypes.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => toggleFavoriteChaiType(opt.value)}
                            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#203F2D] text-white border-[#203F2D] shadow-2xs'
                                : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            {selected ? '✓ ' : ''}{opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Cup Size */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2.5">
                      PREFERRED CUP SIZE
                    </label>
                    <div className="grid grid-cols-3 gap-3 max-w-md">
                      {SIZE_OPTIONS.map((opt) => {
                        const active = preferences.preferredSize === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPreferences((p) => ({ ...p, preferredSize: opt.value }))}
                            className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                              active
                                ? 'bg-[#203F2D] text-white border-[#203F2D] shadow-sm'
                                : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            <span className="block text-xs sm:text-sm font-bold">{opt.label}</span>
                            <span className={`block text-[11px] mt-0.5 ${active ? 'text-white/80' : 'text-[#666B65]'}`}>
                              {opt.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sugar Preference */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2.5">
                      SUGAR PREFERENCE
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {SUGAR_OPTIONS.map((opt) => {
                        const active = preferences.sugarPreference === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPreferences((p) => ({ ...p, sugarPreference: opt.value }))}
                            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#203F2D] text-white border-[#203F2D]'
                                : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Milk Preference */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2.5">
                      MILK BASE
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {MILK_OPTIONS.map((opt) => {
                        const active = preferences.milkPreference === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPreferences((p) => ({ ...p, milkPreference: opt.value }))}
                            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#203F2D] text-white border-[#203F2D]'
                                : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Spice Preference */}
                  <div>
                    <label className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-2.5">
                      SPICE STRENGTH
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {SPICE_OPTIONS.map((opt) => {
                        const active = preferences.spicePreference === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPreferences((p) => ({ ...p, spicePreference: opt.value }))}
                            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#203F2D] text-white border-[#203F2D]'
                                : 'bg-[#FAF8F5] text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingPreferences}
                      className="bg-[#203F2D] hover:bg-[#294B36] active:scale-[0.99] disabled:opacity-70 text-white text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer"
                    >
                      {savingPreferences ? 'Saving Preferences...' : 'Save Chai Preferences'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* ===============================================================
                TAB 4: SECURITY & ACCOUNT
                =============================================================== */}
            {activeTab === 'security' && (
              <div className="space-y-6">
                {/* Change Password Card */}
                <section className="bg-white border border-[#E8EAE6] rounded-3xl p-6 sm:p-8">
                  <div className="border-b border-[#E8EAE6] pb-4 mb-6">
                    <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
                      ACCOUNT SECURITY
                    </p>
                    <h2 className="font-serif text-2xl font-bold text-[#203F2D] mt-1">
                      Change Password
                    </h2>
                    <p className="text-xs sm:text-sm text-[#666B65] mt-1">
                      Update your password regularly to keep your Apni Chai account secure.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                    <div>
                      <label htmlFor="current-password" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                        CURRENT PASSWORD
                      </label>
                      <input
                        id="current-password"
                        type={showPasswords ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#20251F] focus:outline-none focus:bg-white focus:border-[#203F2D]"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-password" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                        NEW PASSWORD (MIN. 6 CHARACTERS)
                      </label>
                      <input
                        id="new-password"
                        type={showPasswords ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#20251F] focus:outline-none focus:bg-white focus:border-[#203F2D]"
                      />
                    </div>

                    <div>
                      <label htmlFor="confirm-new-password" className="block text-[11px] font-bold tracking-[0.14em] uppercase text-[#666B65] mb-1.5">
                        CONFIRM NEW PASSWORD
                      </label>
                      <input
                        id="confirm-new-password"
                        type={showPasswords ? 'text' : 'password'}
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#FAF8F5] border border-[#E8EAE6] rounded-xl px-4 py-3 text-sm text-[#20251F] focus:outline-none focus:bg-white focus:border-[#203F2D]"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-[#666B65] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPasswords}
                        onChange={(e) => setShowPasswords(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#203F2D]"
                      />
                      <span>Show passwords</span>
                    </label>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="bg-[#203F2D] hover:bg-[#294B36] disabled:opacity-70 text-white text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer"
                      >
                        {savingPassword ? 'Updating Password...' : 'Update Password'}
                      </button>
                    </div>
                  </form>
                </section>

                {/* Danger Zone: Deactivate Account */}
                <section className="bg-[#FEECEB]/40 border border-[#FECDCA] rounded-3xl p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#B42318]">
                        Deactivate Account
                      </h3>
                      <p className="text-xs sm:text-sm text-[#666B65] mt-1 max-w-xl">
                        Deactivating your account signs you out and disables future logins. Contact support if you wish to reactivate later.
                      </p>
                    </div>

                    {!confirmDeactivate ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeactivate(true)}
                        className="px-5 py-2.5 rounded-full border border-[#FECDCA] bg-white hover:bg-[#FEECEB] text-xs sm:text-sm font-medium text-[#B42318] transition-colors cursor-pointer flex-shrink-0"
                      >
                        Deactivate Account
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          disabled={deactivating}
                          onClick={handleDeactivateAccount}
                          className="px-5 py-2.5 rounded-full bg-[#B42318] hover:bg-[#912018] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {deactivating ? 'Deactivating...' : 'Confirm Deactivate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeactivate(false)}
                          className="px-4 py-2.5 rounded-full border border-[#E8EAE6] bg-white text-xs font-medium text-[#20251F] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}
