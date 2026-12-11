import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';

const ORDER_STATUS_OPTIONS = [
  'placed',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

const PAYMENT_STATUS_OPTIONS = ['pending', 'paid', 'failed', 'refunded'];

const USER_ROLE_OPTIONS = ['customer', 'delivery', 'delivery_partner', 'admin'];

const CHAI_TYPES = ['masala', 'ginger', 'elaichi', 'kesar', 'kulhad', 'cutting', 'other'];

const TRACK_STEPS = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Brewing' },
  { key: 'out_for_delivery', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

const EMPTY_PRODUCT_FORM = {
  name: '',
  description: '',
  category: '',
  chaiType: 'masala',
  smallPrice: 40,
  mediumPrice: 55,
  largePrice: 70,
  stock: 100,
  image: '',
};

/**
 * Admin Command Center for Apni Chai (/admin):
 * - Full user control (search, role assignment, activate/deactivate, delete)
 * - Full order control (search, status/payment filters, status updates, payment overrides)
 * - Live tracking inspector (5-stage stepper, statusHistory timeline, payment receipt, auto-refresh)
 * - Catalog & Category CRUD + Cloudinary upload
 */
export default function AdminDashboard({ onNavigate }) {
  const { user, token, isAuthenticated, loading: authLoading, apiBaseUrl } = useAuth();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'orders' | 'catalog' | 'users'
  const [feedback, setFeedback] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Overview Stats
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalCustomers: 0,
    totalDeliveryPartners: 0,
    totalUsers: 0,
    totalProducts: 0,
    pendingOrders: 0,
    outForDeliveryOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
    codPendingAmount: 0,
    ordersByStatus: {},
  });

  // Orders Management & Live Inspector
  const [orders, setOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const [inspectedOrder, setInspectedOrder] = useState(null);
  const [inspectedPayment, setInspectedPayment] = useState(null);
  const [adminStatusNote, setAdminStatusNote] = useState('');

  // Catalog: Products & Categories
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // Users Management
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [togglingUserId, setTogglingUserId] = useState(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState(null);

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

  const isAdmin = isAuthenticated && user?.role === 'admin';

  const refreshStats = useCallback(async () => {
    if (!isAdmin || !token) return;
    try {
      const res = await fetch(`${apiBaseUrl}/admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data?.success && data.stats) setStats(data.stats);
    } catch {}
  }, [isAdmin, token, apiBaseUrl]);

  const inspectOrder = useCallback(async (orderId) => {
    if (!isAdmin || !token || !orderId) return;
    try {
      const res = await fetch(`${apiBaseUrl}/admin/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success && data.order) {
        setInspectedOrder(data.order);
        setInspectedPayment(data.payment || null);
      }
    } catch (err) {
      notify('error', err.message);
    }
  }, [isAdmin, token, apiBaseUrl, notify]);

  // Initial dashboard load
  useEffect(() => {
    let isMounted = true;
    if (!isAdmin || !token) return;

    const authHeaders = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${apiBaseUrl}/admin/dashboard`, { headers: authHeaders }).then((r) => r.json()).catch(() => null),
      fetch(`${apiBaseUrl}/products?limit=50`).then((r) => r.json()).catch(() => null),
      fetch(`${apiBaseUrl}/categories`).then((r) => r.json()).catch(() => null),
    ]).then(([dashData, prodData, catData]) => {
      if (!isMounted) return;
      if (dashData?.success && dashData.stats) setStats(dashData.stats);
      if (prodData?.success && Array.isArray(prodData.products)) setProducts(prodData.products);
      if (catData?.success && Array.isArray(catData.categories)) setCategories(catData.categories);
    });

    return () => {
      isMounted = false;
    };
  }, [isAdmin, token, apiBaseUrl]);

  // Fetch Orders when filters/search/page change
  useEffect(() => {
    let isMounted = true;
    if (!isAdmin || !token) return;

    const params = new URLSearchParams({
      page: String(ordersPage),
      limit: '15',
    });
    if (orderStatusFilter) params.set('status', orderStatusFilter);
    if (paymentStatusFilter) params.set('paymentStatus', paymentStatusFilter);
    if (orderSearch.trim()) params.set('search', orderSearch.trim());

    fetch(`${apiBaseUrl}/admin/orders?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (!isMounted) return;
        if (data?.success) {
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          setOrdersTotalPages(data.totalPages || 1);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isAdmin, token, apiBaseUrl, ordersPage, orderStatusFilter, paymentStatusFilter, orderSearch]);

  // Fetch Users when filters/search change
  useEffect(() => {
    let isMounted = true;
    if (!isAdmin || !token) return;

    const params = new URLSearchParams({ limit: '50' });
    if (userRoleFilter) params.set('role', userRoleFilter);
    if (userStatusFilter) params.set('isActive', userStatusFilter);
    if (userSearch.trim()) params.set('search', userSearch.trim());

    fetch(`${apiBaseUrl}/admin/users?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data.users)) {
          setUsers(data.users);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isAdmin, token, apiBaseUrl, userRoleFilter, userStatusFilter, userSearch]);

  // Live 15s polling when Auto-Refresh is enabled
  useEffect(() => {
    if (!isAdmin || !token || !autoRefresh) return;
    const timer = setInterval(() => {
      refreshStats();
      if (inspectedOrder?._id) {
        inspectOrder(inspectedOrder._id);
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [isAdmin, token, autoRefresh, refreshStats, inspectedOrder, inspectOrder]);

  // Update Order Status
  const handleOrderStatusChange = async (orderId, newStatus, customNote = '') => {
    try {
      setUpdatingOrderId(orderId);
      const res = await fetch(`${apiBaseUrl}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: newStatus,
          note: customNote.trim() || `Updated by admin to ${newStatus.replace(/_/g, ' ')}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update order status.');
      }

      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, ...data.order } : o))
      );
      if (inspectedOrder?._id === orderId) {
        setInspectedOrder((prev) => ({ ...prev, ...data.order }));
        setAdminStatusNote('');
      }
      notify('success', `Order status updated to ${newStatus.replace(/_/g, ' ')}.`);
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Update Order Payment Status
  const handlePaymentStatusChange = async (orderId, newPaymentStatus) => {
    try {
      setUpdatingOrderId(orderId);
      const res = await fetch(`${apiBaseUrl}/admin/orders/${orderId}/payment`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentStatus: newPaymentStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update payment status.');
      }
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, paymentStatus: data.order.paymentStatus } : o))
      );
      if (inspectedOrder?._id === orderId) {
        setInspectedOrder((prev) => ({ ...prev, paymentStatus: data.order.paymentStatus }));
      }
      notify('success', data.message);
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Toggle User Active/Inactive
  const handleToggleUserStatus = async (targetUserId) => {
    try {
      setTogglingUserId(targetUserId);
      const res = await fetch(`${apiBaseUrl}/admin/users/${targetUserId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update user status.');
      }

      setUsers((prev) =>
        prev.map((u) => (u._id === targetUserId ? { ...u, isActive: data.user.isActive } : u))
      );
      notify('success', data.message);
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setTogglingUserId(null);
    }
  };

  // Update User Role
  const handleUpdateUserRole = async (targetUserId, newRole) => {
    try {
      setTogglingUserId(targetUserId);
      const res = await fetch(`${apiBaseUrl}/admin/users/${targetUserId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update user role.');
      }

      setUsers((prev) =>
        prev.map((u) => (u._id === targetUserId ? { ...u, role: data.user.role } : u))
      );
      notify('success', data.message);
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setTogglingUserId(null);
    }
  };

  // Delete User
  const handleDeleteUser = async (targetUserId) => {
    try {
      setTogglingUserId(targetUserId);
      const res = await fetch(`${apiBaseUrl}/admin/users/${targetUserId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete user.');
      }
      setUsers((prev) => prev.filter((u) => u._id !== targetUserId));
      setConfirmDeleteUserId(null);
      notify('success', data.message);
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setTogglingUserId(null);
    }
  };

  // Upload Product Image via /api/v1/upload/single
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', 'apni-chai/products');

    try {
      setUploadingImage(true);
      const res = await fetch(`${apiBaseUrl}/upload/single`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Image upload failed.');
      }
      setProductForm((prev) => ({ ...prev, image: data.url }));
      notify('success', 'Product image uploaded to Cloudinary.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  // Create / Update Product
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.category) {
      notify('error', 'Please create or select a category first.');
      return;
    }

    const payload = {
      name: productForm.name.trim(),
      description: productForm.description.trim(),
      category: productForm.category,
      chaiType: productForm.chaiType,
      stock: Number(productForm.stock) || 100,
      image: productForm.image.trim(),
      sizes: [
        { name: 'small', price: Number(productForm.smallPrice) || 40 },
        { name: 'medium', price: Number(productForm.mediumPrice) || 55 },
        { name: 'large', price: Number(productForm.largePrice) || 70 },
      ],
    };

    try {
      setSavingProduct(true);
      const isEdit = Boolean(editingProductId);
      const endpoint = isEdit
        ? `${apiBaseUrl}/products/${editingProductId}`
        : `${apiBaseUrl}/products`;

      const res = await fetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save product.');
      }

      const listRes = await fetch(`${apiBaseUrl}/products?limit=50`).then((r) => r.json());
      if (listRes?.success) setProducts(listRes.products || []);

      setShowProductForm(false);
      setEditingProductId(null);
      setProductForm(EMPTY_PRODUCT_FORM);
      notify('success', data.message || 'Product saved.');
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductAvailability = async (productId) => {
    try {
      const res = await fetch(`${apiBaseUrl}/products/${productId}/availability`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to toggle availability.');
      }
      setProducts((prev) =>
        prev.map((p) => (p._id === productId ? { ...p, isAvailable: data.product?.isAvailable ?? !p.isAvailable } : p))
      );
      notify('success', data.message || 'Product availability updated.');
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteProduct = async (productId) => {
    try {
      const res = await fetch(`${apiBaseUrl}/products/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete product.');
      }
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      notify('success', 'Product removed.');
      refreshStats();
    } catch (err) {
      notify('error', err.message);
    }
  };

  // Create & Delete Category
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      setSavingCategory(true);
      const res = await fetch(`${apiBaseUrl}/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          description: newCategoryDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to create category.');
      }
      setCategories((prev) => [...prev, data.category]);
      setNewCategoryName('');
      setNewCategoryDesc('');
      notify('success', `Category "${data.category.name}" created.`);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId) => {
    try {
      const res = await fetch(`${apiBaseUrl}/categories/${catId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete category.');
      }
      setCategories((prev) => prev.filter((c) => c._id !== catId));
      notify('success', 'Category deleted.');
    } catch (err) {
      notify('error', err.message);
    }
  };

  const getTrackIndex = (status) => {
    const idx = TRACK_STEPS.findIndex((s) => s.key === status);
    return idx === -1 ? 0 : idx;
  };

  // Guard: Non-admin or unauthenticated
  if (!authLoading && !isAdmin) {
    return (
      <div className="bg-white min-h-[75vh] flex items-center justify-center py-16 px-4">
        <div className="max-w-md w-full text-center bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 sm:p-10">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#8B6532] mb-1.5">
            ADMIN PORTAL
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#203F2D] mb-3">
            {isAuthenticated ? 'Admin Access Required' : 'Sign In as Admin'}
          </h1>
          <p className="text-sm text-[#666B65] mb-6">
            {isAuthenticated
              ? 'Your current account does not have administrator privileges.'
              : 'Please sign in with the Apni Chai special admin credentials to control users, orders, and live tracking.'}
          </p>
          <button
            type="button"
            onClick={() => handleLink(isAuthenticated ? '/' : '/login')}
            className="w-full bg-[#203F2D] hover:bg-[#294B36] text-white font-medium py-3.5 rounded-full text-sm cursor-pointer"
          >
            {isAuthenticated ? 'Return Home' : 'Go to Admin Login'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8EAE6] pb-5 mb-8">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
                OPERATIONS &amp; TRACKING COMMAND
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EDF7EE] text-[#1D6329]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1D6329] animate-pulse" />
                {autoRefresh ? 'Live 15s' : 'Paused'}
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mt-1">
              Apni Chai Admin Panel
            </h1>
            <p className="text-xs sm:text-sm text-[#666B65] mt-1">
              Full control over all users, all orders, live delivery tracking, payments, and menu catalog.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] bg-[#FAF8F5] hover:bg-[#EAF0EA]/60 text-xs font-medium text-[#20251F] cursor-pointer"
            >
              {autoRefresh ? '⏸ Pause Live Sync' : '▶ Resume Live Sync'}
            </button>
            <button
              type="button"
              onClick={refreshStats}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-xs font-medium text-[#20251F] cursor-pointer"
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              onClick={() => handleLink('/delivery')}
              className="px-4 py-2 rounded-full bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium cursor-pointer"
            >
              Delivery Console →
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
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

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {[
            { id: 'overview', label: 'Overview & Live Tracker' },
            { id: 'orders', label: `All Orders (${stats.totalOrders || orders.length})` },
            { id: 'users', label: `All Users (${stats.totalUsers || users.length})` },
            { id: 'catalog', label: `Catalog (${products.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#203F2D] text-white shadow-2xs'
                  : 'bg-[#FAF8F5] text-[#20251F] border border-[#E8EAE6] hover:bg-[#EAF0EA]/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* =================================================================
            TAB 1: OVERVIEW & LIVE TRACKER
            ================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
              {[
                { label: 'REVENUE (PAID)', value: `₹${stats.totalRevenue}`, accent: 'text-[#203F2D]' },
                { label: 'COD PENDING', value: `₹${stats.codPendingAmount}`, accent: 'text-[#8B6532]' },
                { label: 'TOTAL ORDERS', value: stats.totalOrders, accent: 'text-[#20251F]' },
                { label: 'IN KITCHEN', value: stats.pendingOrders, accent: 'text-[#8B6532]' },
                { label: 'ON THE WAY', value: stats.outForDeliveryOrders, accent: 'text-[#203F2D]' },
                { label: 'DELIVERED', value: stats.deliveredOrders, accent: 'text-[#1D6329]' },
                { label: 'ALL USERS', value: stats.totalUsers, accent: 'text-[#20251F]' },
                { label: 'DELIVERY STAFF', value: stats.totalDeliveryPartners, accent: 'text-[#203F2D]' },
              ].map((card) => (
                <div key={card.label} className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-4">
                  <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#666B65]">
                    {card.label}
                  </p>
                  <p className={`font-serif text-2xl font-bold mt-1.5 ${card.accent}`}>
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Live Pipeline Breakdown */}
            <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-6">
              <h2 className="font-serif text-lg font-bold text-[#20251F] mb-4">
                Live Order Pipeline Breakdown
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {ORDER_STATUS_OPTIONS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setOrderStatusFilter(st);
                      setActiveTab('orders');
                    }}
                    className="bg-white border border-[#E8EAE6] hover:border-[#203F2D] rounded-2xl p-3.5 text-left transition-all cursor-pointer"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#666B65]">
                      {st.replace(/_/g, ' ')}
                    </p>
                    <p className="font-serif text-2xl font-bold text-[#203F2D] mt-1">
                      {stats.ordersByStatus?.[st] || 0}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Recent Orders Snapshot */}
            <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-xl font-bold text-[#20251F]">Live Order Feed</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-[#203F2D] hover:underline cursor-pointer"
                >
                  Open Full Order Control →
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-[#666B65] py-6 text-center">No orders found yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-[#E8EAE6] text-[11px] uppercase text-[#666B65]">
                      <tr>
                        <th className="py-2.5 pr-4">Order #</th>
                        <th className="py-2.5 pr-4">Customer</th>
                        <th className="py-2.5 pr-4">City</th>
                        <th className="py-2.5 pr-4">Amount</th>
                        <th className="py-2.5 pr-4">Payment</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Track</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAE6]/60">
                      {orders.slice(0, 8).map((o) => (
                        <tr key={o._id}>
                          <td className="py-3 pr-4 font-bold text-[#20251F]">#{o.orderNumber}</td>
                          <td className="py-3 pr-4 text-[#666B65]">{o.user?.name || o.deliveryAddress?.fullName}</td>
                          <td className="py-3 pr-4 text-[#666B65]">{o.deliveryAddress?.city}</td>
                          <td className="py-3 pr-4 font-semibold text-[#203F2D]">₹{o.totalAmount}</td>
                          <td className="py-3 pr-4 uppercase text-xs">{o.paymentMethod} ({o.paymentStatus})</td>
                          <td className="py-3 pr-4 capitalize font-medium">{o.orderStatus.replace(/_/g, ' ')}</td>
                          <td className="py-3">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('orders');
                                inspectOrder(o._id);
                              }}
                              className="text-xs font-semibold text-[#203F2D] hover:underline cursor-pointer"
                            >
                              Track →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 2: ALL ORDERS & LIVE TRACKING CONTROL
            ================================================================= */}
        {activeTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            {/* LEFT: Order Queue */}
            <div className="lg:col-span-7 bg-white border border-[#E8EAE6] rounded-3xl p-6 space-y-5">
              <div className="space-y-3 border-b border-[#E8EAE6] pb-4">
                <h2 className="font-serif text-2xl font-bold text-[#20251F]">All Orders Control</h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => {
                      setOrdersPage(1);
                      setOrderSearch(e.target.value);
                    }}
                    placeholder="Search Order #, customer, phone, city..."
                    className="flex-1 min-w-[180px] bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-4 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                  />

                  <select
                    value={orderStatusFilter}
                    onChange={(e) => {
                      setOrdersPage(1);
                      setOrderStatusFilter(e.target.value);
                    }}
                    className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3.5 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                  >
                    <option value="">All Statuses</option>
                    {ORDER_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                    ))}
                  </select>

                  <select
                    value={paymentStatusFilter}
                    onChange={(e) => {
                      setOrdersPage(1);
                      setPaymentStatusFilter(e.target.value);
                    }}
                    className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3.5 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                  >
                    <option value="">All Payments</option>
                    {PAYMENT_STATUS_OPTIONS.map((ps) => (
                      <option key={ps} value={ps}>{ps}</option>
                    ))}
                  </select>
                </div>
              </div>

              {orders.length === 0 ? (
                <p className="text-sm text-[#666B65] py-10 text-center">No matching orders found.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => {
                    const isSelected = inspectedOrder?._id === order._id;
                    return (
                      <div
                        key={order._id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isSelected
                            ? 'bg-[#FAF8F5] border-[#203F2D] shadow-xs'
                            : 'bg-white border-[#E8EAE6] hover:border-[#D9DFD7]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-serif font-bold text-base text-[#20251F]">
                                #{order.orderNumber}
                              </span>
                              <span className="text-xs font-bold text-[#203F2D]">₹{order.totalAmount}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#EAF0EA] text-[#203F2D]">
                                {order.paymentMethod} · {order.paymentStatus}
                              </span>
                            </div>
                            <p className="text-xs text-[#666B65]">
                              <strong className="text-[#20251F]">{order.user?.name || order.deliveryAddress?.fullName}</strong>{' '}
                              · {order.deliveryAddress?.city} ({order.deliveryAddress?.phone})
                            </p>
                            <p className="text-[11px] text-[#666B65]">
                              {order.items.map((i) => `${i.quantity}× ${i.productName} (${i.size})`).join(', ')}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-2">
                            <select
                              disabled={updatingOrderId === order._id}
                              value={order.orderStatus}
                              onChange={(e) => handleOrderStatusChange(order._id, e.target.value)}
                              className="bg-white border border-[#E8EAE6] rounded-full px-3 py-1.5 text-xs font-semibold text-[#203F2D] focus:outline-none cursor-pointer"
                            >
                              {ORDER_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => inspectOrder(order._id)}
                              className="text-[11px] font-semibold text-[#203F2D] hover:underline cursor-pointer"
                            >
                              {isSelected ? 'Tracking Active →' : 'Track & Control →'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {ordersTotalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={ordersPage <= 1}
                    onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs disabled:opacity-40 cursor-pointer"
                  >
                    ← Prev
                  </button>
                  <span className="text-xs text-[#666B65]">Page {ordersPage} of {ordersTotalPages}</span>
                  <button
                    type="button"
                    disabled={ordersPage >= ordersTotalPages}
                    onClick={() => setOrdersPage((p) => Math.min(ordersTotalPages, p + 1))}
                    className="px-4 py-2 rounded-full border border-[#E8EAE6] text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>

            {/* RIGHT: Sticky Live Order Tracking & Override Inspector */}
            <div className="lg:col-span-5 sticky top-28">
              {inspectedOrder ? (
                <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 shadow-sm space-y-5">
                  <div className="flex items-start justify-between border-b border-[#E8EAE6] pb-3.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B6532]">
                        ORDER TRACKING INSPECTOR
                      </span>
                      <h3 className="font-serif text-2xl font-bold text-[#20251F]">
                        #{inspectedOrder.orderNumber}
                      </h3>
                      <p className="text-[11px] text-[#666B65]">
                        Placed {new Date(inspectedOrder.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedOrder(null)}
                      className="text-xs text-[#666B65] hover:text-[#20251F] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {/* 5-Stage Progress Stepper */}
                  {inspectedOrder.orderStatus !== 'cancelled' && (
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold mb-1.5">
                        {TRACK_STEPS.map((s, i) => (
                          <span
                            key={s.key}
                            className={i <= getTrackIndex(inspectedOrder.orderStatus) ? 'text-[#203F2D]' : 'text-[#9A9890]'}
                          >
                            {s.label}
                          </span>
                        ))}
                      </div>
                      <div className="w-full h-1.5 bg-[#E8EAE6] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#203F2D] transition-all duration-300"
                          style={{
                            width: `${((getTrackIndex(inspectedOrder.orderStatus) + 1) / TRACK_STEPS.length) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Admin Status Override + Custom Note */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8EAE6] space-y-2.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#666B65]">
                      UPDATE ORDER STATUS &amp; NOTE
                    </label>
                    <input
                      type="text"
                      value={adminStatusNote}
                      onChange={(e) => setAdminStatusNote(e.target.value)}
                      placeholder="Optional tracking note (e.g. Dispatched with Raj)..."
                      className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#203F2D]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {ORDER_STATUS_OPTIONS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingOrderId === inspectedOrder._id}
                          onClick={() => handleOrderStatusChange(inspectedOrder._id, st, adminStatusNote)}
                          className={`px-3 py-1 rounded-full text-[11px] font-medium capitalize border cursor-pointer ${
                            inspectedOrder.orderStatus === st
                              ? 'bg-[#203F2D] text-white border-[#203F2D]'
                              : 'bg-white text-[#20251F] border-[#E8EAE6] hover:bg-[#EAF0EA]'
                          }`}
                        >
                          {st.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Payment Control */}
                  <div className="p-4 rounded-2xl border border-[#E8EAE6] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold uppercase tracking-wider text-[#666B65]">Payment Control</span>
                      <span className="font-bold text-[#203F2D]">₹{inspectedOrder.totalAmount}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#666B65] uppercase">
                        {inspectedOrder.paymentMethod} {inspectedPayment?.transactionId ? `· ${inspectedPayment.transactionId}` : ''}
                      </span>
                      <select
                        disabled={updatingOrderId === inspectedOrder._id}
                        value={inspectedOrder.paymentStatus}
                        onChange={(e) => handlePaymentStatusChange(inspectedOrder._id, e.target.value)}
                        className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3 py-1 text-xs font-semibold text-[#20251F] cursor-pointer"
                      >
                        {PAYMENT_STATUS_OPTIONS.map((ps) => (
                          <option key={ps} value={ps}>{ps}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Customer & Delivery Details */}
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8EAE6] text-xs space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B6532]">DELIVERY TARGET</p>
                    <p className="font-semibold text-[#20251F]">
                      {inspectedOrder.deliveryAddress?.fullName} ({inspectedOrder.deliveryAddress?.phone})
                    </p>
                    <p className="text-[#666B65]">
                      {inspectedOrder.deliveryAddress?.houseNumber}, {inspectedOrder.deliveryAddress?.street}
                      {inspectedOrder.deliveryAddress?.area ? `, ${inspectedOrder.deliveryAddress.area}` : ''},{' '}
                      {inspectedOrder.deliveryAddress?.city}, {inspectedOrder.deliveryAddress?.state} -{' '}
                      {inspectedOrder.deliveryAddress?.postalCode}
                    </p>
                    {inspectedOrder.notes && (
                      <p className="text-[#8B6532] pt-1 font-medium">Note: {inspectedOrder.notes}</p>
                    )}
                  </div>

                  {/* Full Audit Timeline */}
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-[#666B65] mb-2.5">
                      Tracking Timeline
                    </h4>
                    <div className="space-y-2.5 border-l-2 border-[#EAF0EA] pl-3.5 ml-1">
                      {(inspectedOrder.statusHistory || []).map((entry, idx) => (
                        <div key={idx} className="relative text-xs">
                          <span className="w-2 h-2 rounded-full bg-[#203F2D] absolute -left-[19px] top-1.5" />
                          <p className="font-bold text-[#20251F] capitalize">{entry.status?.replace(/_/g, ' ')}</p>
                          {entry.note && <p className="text-[#666B65]">{entry.note}</p>}
                          {entry.changedAt && (
                            <p className="text-[10px] text-[#9A9890]">
                              {new Date(entry.changedAt).toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-8 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8B6532] mb-1">
                    LIVE INSPECTOR
                  </p>
                  <h3 className="font-serif text-xl font-bold text-[#203F2D] mb-2">
                    Track &amp; Control Any Order
                  </h3>
                  <p className="text-xs text-[#666B65] leading-relaxed">
                    Click &ldquo;Track &amp; Control →&rdquo; on any order to inspect its timeline, override payment status, or add live tracking updates.
                  </p>
                </div>
              )}
            </div>

          </div>
        )}

        {/* =================================================================
            TAB 3: ALL USERS CONTROL
            ================================================================= */}
        {activeTab === 'users' && (
          <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAE6] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#20251F]">All Users Management</h2>
                <p className="text-xs text-[#666B65] mt-0.5">
                  Search accounts, assign roles (Customer, Delivery Partner, Admin), activate/deactivate, or remove users.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, phone..."
                  className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-4 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3.5 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                >
                  <option value="">All Roles</option>
                  {USER_ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3.5 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                >
                  <option value="">All Statuses</option>
                  <option value="true">Active Only</option>
                  <option value="false">Inactive Only</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E8EAE6] text-[11px] uppercase text-[#666B65]">
                  <tr>
                    <th className="py-2.5 pr-4">User</th>
                    <th className="py-2.5 pr-4">Contact</th>
                    <th className="py-2.5 pr-4">Role Control</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAE6]/60">
                  {users.map((u) => {
                    const isSelf = u._id === user?._id;
                    return (
                      <tr key={u._id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#20251F]">
                            {u.name} {isSelf && <span className="text-[10px] text-[#8B6532]">(You)</span>}
                          </p>
                          <p className="text-[11px] text-[#8A9088]">
                            Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-[#666B65]">
                          <p>{u.email}</p>
                          {u.phone && <p className="text-[11px]">{u.phone}</p>}
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            disabled={togglingUserId === u._id || isSelf}
                            value={u.role}
                            onChange={(e) => handleUpdateUserRole(u._id, e.target.value)}
                            className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-3 py-1 text-xs font-medium capitalize disabled:opacity-50 cursor-pointer"
                          >
                            {USER_ROLE_OPTIONS.map((r) => (
                              <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            u.isActive ? 'bg-[#EDF7EE] text-[#1D6329]' : 'bg-[#FEECEB] text-[#B42318]'
                          }`}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              disabled={togglingUserId === u._id || isSelf}
                              onClick={() => handleToggleUserStatus(u._id)}
                              className="text-xs font-semibold text-[#203F2D] hover:underline disabled:opacity-40 cursor-pointer"
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>

                            {!isSelf && (
                              confirmDeleteUserId === u._id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={togglingUserId === u._id}
                                    onClick={() => handleDeleteUser(u._id)}
                                    className="text-[11px] font-bold text-[#B42318] underline cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="text-[11px] text-[#666B65] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(u._id)}
                                  className="text-xs font-medium text-[#B42318] hover:underline cursor-pointer"
                                >
                                  Delete
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {users.length === 0 && (
                <p className="text-xs text-[#666B65] py-8 text-center">No users match the selected filters.</p>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 4: CATALOG (PRODUCTS & CATEGORIES)
            ================================================================= */}
        {activeTab === 'catalog' && (
          <div className="space-y-8">
            {/* Categories Card */}
            <div className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-3xl p-6">
              <h2 className="font-serif text-xl font-bold text-[#20251F] mb-3">Categories</h2>
              <form onSubmit={handleCreateCategory} className="flex flex-wrap gap-3 mb-4">
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name (e.g. Signature Chai)"
                  className="bg-white border border-[#E8EAE6] rounded-full px-4 py-2 text-xs sm:text-sm flex-1 min-w-[200px] focus:outline-none focus:border-[#203F2D]"
                />
                <input
                  type="text"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="bg-white border border-[#E8EAE6] rounded-full px-4 py-2 text-xs sm:text-sm flex-1 min-w-[200px] focus:outline-none focus:border-[#203F2D]"
                />
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium px-5 py-2 rounded-full cursor-pointer disabled:opacity-60"
                >
                  {savingCategory ? 'Adding...' : '+ Add Category'}
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <span
                    key={cat._id}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E8EAE6] text-xs font-medium text-[#20251F]"
                  >
                    <span>{cat.name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat._id)}
                      className="text-[#B42318] hover:opacity-75 cursor-pointer"
                      aria-label={`Delete ${cat.name}`}
                    >
                      ✕
                    </button>
                  </span>
                ))}
                {categories.length === 0 && (
                  <p className="text-xs text-[#666B65]">No categories yet. Add one above before creating products.</p>
                )}
              </div>
            </div>

            {/* Products Card */}
            <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E8EAE6] pb-4">
                <h2 className="font-serif text-2xl font-bold text-[#20251F]">Chai Products</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProductId(null);
                    setProductForm({
                      ...EMPTY_PRODUCT_FORM,
                      category: categories[0]?._id || '',
                    });
                    setShowProductForm((s) => !s);
                  }}
                  className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs font-medium px-5 py-2.5 rounded-full cursor-pointer"
                >
                  {showProductForm ? 'Close Form' : '+ Add Chai Product'}
                </button>
              </div>

              {showProductForm && (
                <form onSubmit={handleSaveProduct} className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-5 space-y-4">
                  <h3 className="font-serif text-lg font-bold text-[#20251F]">
                    {editingProductId ? 'Edit Chai Product' : 'New Chai Product'}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Product Name *"
                      value={productForm.name}
                      onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />

                    <select
                      required
                      value={productForm.category}
                      onChange={(e) => setProductForm((p) => ({ ...p, category: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    >
                      <option value="">Select Category *</option>
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>{c.name}</option>
                      ))}
                    </select>

                    <select
                      value={productForm.chaiType}
                      onChange={(e) => setProductForm((p) => ({ ...p, chaiType: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm capitalize focus:outline-none focus:border-[#203F2D]"
                    >
                      {CHAI_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0"
                      placeholder="Stock Quantity"
                      value={productForm.stock}
                      onChange={(e) => setProductForm((p) => ({ ...p, stock: e.target.value }))}
                      className="bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203F2D]"
                    />
                  </div>

                  <textarea
                    rows="2"
                    required
                    placeholder="Product Description *"
                    value={productForm.description}
                    onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full bg-white border border-[#E8EAE6] rounded-xl p-3 text-sm focus:outline-none focus:border-[#203F2D]"
                  />

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#666B65] mb-1">Small (₹)</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={productForm.smallPrice}
                        onChange={(e) => setProductForm((p) => ({ ...p, smallPrice: e.target.value }))}
                        className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#666B65] mb-1">Medium (₹)</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={productForm.mediumPrice}
                        onChange={(e) => setProductForm((p) => ({ ...p, mediumPrice: e.target.value }))}
                        className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#666B65] mb-1">Large (₹)</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={productForm.largePrice}
                        onChange={(e) => setProductForm((p) => ({ ...p, largePrice: e.target.value }))}
                        className="w-full bg-white border border-[#E8EAE6] rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* Image URL + Cloudinary Upload */}
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <input
                      type="text"
                      placeholder="Image URL or upload via Cloudinary"
                      value={productForm.image}
                      onChange={(e) => setProductForm((p) => ({ ...p, image: e.target.value }))}
                      className="flex-1 w-full bg-white border border-[#E8EAE6] rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    <label className="px-4 py-2.5 rounded-full border border-[#203F2D] text-[#203F2D] text-xs font-medium hover:bg-[#EAF0EA] cursor-pointer flex-shrink-0">
                      {uploadingImage ? 'Uploading...' : 'Upload Image'}
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="bg-[#203F2D] hover:bg-[#294B36] text-white text-xs sm:text-sm font-medium px-6 py-2.5 rounded-full cursor-pointer disabled:opacity-60"
                  >
                    {savingProduct ? 'Saving...' : editingProductId ? 'Update Product' : 'Create Product'}
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {products.map((prod) => (
                  <div key={prod._id} className="p-4 rounded-2xl border border-[#E8EAE6] flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif font-bold text-base text-[#20251F] truncate">{prod.name}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          prod.isAvailable ? 'bg-[#EDF7EE] text-[#1D6329]' : 'bg-[#FEECEB] text-[#B42318]'
                        }`}>
                          {prod.isAvailable ? 'Available' : 'Paused'}
                        </span>
                      </div>
                      <p className="text-xs text-[#666B65] mt-0.5 line-clamp-2">{prod.description}</p>
                      <p className="text-[11px] font-medium text-[#203F2D] mt-1.5 capitalize">
                        {prod.chaiType} · {prod.sizes?.map((s) => `${s.name}: ₹${s.price}`).join(' | ')}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5 flex-shrink-0 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleProductAvailability(prod._id)}
                        className="px-3 py-1 rounded-full border border-[#E8EAE6] hover:bg-[#EAF0EA] text-[#20251F] cursor-pointer"
                      >
                        {prod.isAvailable ? 'Pause' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProductId(prod._id);
                          setProductForm({
                            name: prod.name,
                            description: prod.description,
                            category: prod.category?._id || prod.category || '',
                            chaiType: prod.chaiType,
                            smallPrice: prod.sizes?.find((s) => s.name === 'small')?.price || 40,
                            mediumPrice: prod.sizes?.find((s) => s.name === 'medium')?.price || 55,
                            largePrice: prod.sizes?.find((s) => s.name === 'large')?.price || 70,
                            stock: prod.stock ?? 100,
                            image: prod.image || '',
                          });
                          setShowProductForm(true);
                        }}
                        className="px-3 py-1 rounded-full border border-[#E8EAE6] hover:bg-[#EAF0EA] text-[#203F2D] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod._id)}
                        className="px-3 py-1 rounded-full border border-[#FECDCA] text-[#B42318] hover:bg-[#FEECEB] cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
