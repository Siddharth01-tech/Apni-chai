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

const CHAI_TYPES = ['masala', 'ginger', 'elaichi', 'kesar', 'kulhad', 'cutting', 'other'];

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
 * Admin Dashboard Screen for Apni Chai (/admin):
 * - Clean white editorial layout with #203F2D dark forest green accents
 * - Tabs: Overview, Orders, Products & Categories, Users
 * - Integrates /api/v1/admin/*, /api/v1/orders/:id/status, /api/v1/products/*,
 *   /api/v1/categories/*, and /api/v1/upload/single
 */
export default function AdminDashboard({ onNavigate }) {
  const { user, token, isAuthenticated, loading: authLoading, apiBaseUrl } = useAuth();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'orders' | 'catalog' | 'users'
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }

  // Overview Stats
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  });

  // Orders Management
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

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
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [togglingUserId, setTogglingUserId] = useState(null);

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

  // Fetch initial dashboard data when admin is signed in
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
      if (dashData?.success && dashData.stats) {
        setStats(dashData.stats);
      }
      if (prodData?.success && Array.isArray(prodData.products)) {
        setProducts(prodData.products);
      }
      if (catData?.success && Array.isArray(catData.categories)) {
        setCategories(catData.categories);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [isAdmin, token, apiBaseUrl]);

  // Fetch Orders when orders tab or filters change
  useEffect(() => {
    let isMounted = true;
    if (!isAdmin || !token) return;

    const params = new URLSearchParams({
      page: String(ordersPage),
      limit: '15',
    });
    if (orderStatusFilter) params.set('status', orderStatusFilter);
    if (paymentStatusFilter) params.set('paymentStatus', paymentStatusFilter);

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
  }, [isAdmin, token, apiBaseUrl, ordersPage, orderStatusFilter, paymentStatusFilter]);

  // Fetch Users when role filter changes
  useEffect(() => {
    let isMounted = true;
    if (!isAdmin || !token) return;

    const params = new URLSearchParams({ limit: '50' });
    if (userRoleFilter) params.set('role', userRoleFilter);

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
  }, [isAdmin, token, apiBaseUrl, userRoleFilter]);

  const refreshStats = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.stats) setStats(data.stats);
    } catch {}
  };

  // Update Order Status
  const handleOrderStatusChange = async (orderId, newStatus) => {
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
          note: `Updated by admin to ${newStatus.replace(/_/g, ' ')}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update order status.');
      }

      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, ...data.order } : o))
      );
      notify('success', `Order status updated to ${newStatus.replace(/_/g, ' ')}.`);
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

      // Reload products list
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
              : 'Please sign in with an administrator account to access Apni Chai operations.'}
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8EAE6] pb-5 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8B6532]">
              OPERATIONS CONSOLE
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#203F2D] mt-1">
              Apni Chai Admin Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#666B65] mt-1">
              Monitor revenue, manage live chai orders, update menu catalog, and administer accounts.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleLink('/delivery')}
              className="px-4 py-2 rounded-full border border-[#E8EAE6] bg-white hover:bg-[#EAF0EA]/60 text-xs font-medium text-[#20251F] cursor-pointer"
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
            { id: 'overview', label: 'Overview & KPIs' },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'catalog', label: `Catalog (${products.length})` },
            { id: 'users', label: `Users (${users.length})` },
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
            TAB 1: OVERVIEW & KPIS
            ================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'TOTAL REVENUE', value: `₹${stats.totalRevenue}`, accent: 'text-[#203F2D]' },
                { label: 'TOTAL ORDERS', value: stats.totalOrders, accent: 'text-[#20251F]' },
                { label: 'PENDING BREWS', value: stats.pendingOrders, accent: 'text-[#8B6532]' },
                { label: 'ACTIVE CHAIS', value: stats.totalProducts, accent: 'text-[#203F2D]' },
                { label: 'CUSTOMERS', value: stats.totalCustomers, accent: 'text-[#20251F]' },
              ].map((card) => (
                <div key={card.label} className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-2xl p-5">
                  <p className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#666B65]">
                    {card.label}
                  </p>
                  <p className={`font-serif text-3xl font-bold mt-2 ${card.accent}`}>
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Recent Orders Snapshot */}
            <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-xl font-bold text-[#20251F]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-[#203F2D] hover:underline cursor-pointer"
                >
                  Manage All Orders →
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
                        <th className="py-2.5 pr-4">Amount</th>
                        <th className="py-2.5 pr-4">Payment</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAE6]/60">
                      {orders.slice(0, 5).map((o) => (
                        <tr key={o._id}>
                          <td className="py-3 pr-4 font-bold text-[#20251F]">#{o.orderNumber}</td>
                          <td className="py-3 pr-4 text-[#666B65]">{o.user?.name || o.deliveryAddress?.fullName}</td>
                          <td className="py-3 pr-4 font-semibold text-[#203F2D]">₹{o.totalAmount}</td>
                          <td className="py-3 pr-4 uppercase text-xs">{o.paymentMethod} ({o.paymentStatus})</td>
                          <td className="py-3 capitalize font-medium">{o.orderStatus.replace(/_/g, ' ')}</td>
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
            TAB 2: ORDERS MANAGEMENT
            ================================================================= */}
        {activeTab === 'orders' && (
          <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAE6] pb-4">
              <h2 className="font-serif text-2xl font-bold text-[#20251F]">Order Queue</h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={orderStatusFilter}
                  onChange={(e) => {
                    setOrdersPage(1);
                    setOrderStatusFilter(e.target.value);
                  }}
                  className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-4 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                >
                  <option value="">All Order Statuses</option>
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
                  className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-4 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
                >
                  <option value="">All Payment Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            {orders.length === 0 ? (
              <p className="text-sm text-[#666B65] py-10 text-center">No matching orders found.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order._id}
                    className="p-4 sm:p-5 rounded-2xl border border-[#E8EAE6] bg-[#FAF8F5]/60 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-serif font-bold text-base text-[#20251F]">
                          #{order.orderNumber}
                        </span>
                        <span className="text-xs font-semibold text-[#203F2D]">₹{order.totalAmount}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-white border border-[#E8EAE6]">
                          {order.paymentMethod} · {order.paymentStatus}
                        </span>
                      </div>
                      <p className="text-xs text-[#666B65]">
                        Customer: <strong className="text-[#20251F]">{order.user?.name || order.deliveryAddress?.fullName}</strong>{' '}
                        ({order.user?.email || order.deliveryAddress?.phone})
                      </p>
                      <p className="text-xs text-[#666B65]">
                        Items: {order.items.map((i) => `${i.quantity}× ${i.productName} (${i.size})`).join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-[#666B65]">Status:</label>
                      <select
                        disabled={updatingOrderId === order._id}
                        value={order.orderStatus}
                        onChange={(e) => handleOrderStatusChange(order._id, e.target.value)}
                        className="bg-white border border-[#E8EAE6] rounded-full px-3.5 py-2 text-xs font-semibold text-[#203F2D] focus:outline-none focus:border-[#203F2D] cursor-pointer"
                      >
                        {ORDER_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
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
        )}

        {/* =================================================================
            TAB 3: CATALOG (PRODUCTS & CATEGORIES)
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

        {/* =================================================================
            TAB 4: USERS MANAGEMENT
            ================================================================= */}
        {activeTab === 'users' && (
          <div className="bg-white border border-[#E8EAE6] rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAE6] pb-4">
              <h2 className="font-serif text-2xl font-bold text-[#20251F]">Registered Users</h2>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="bg-[#FAF8F5] border border-[#E8EAE6] rounded-full px-4 py-2 text-xs text-[#20251F] focus:outline-none focus:border-[#203F2D]"
              >
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
                <option value="delivery">Delivery Partner</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E8EAE6] text-[11px] uppercase text-[#666B65]">
                  <tr>
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAE6]/60">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-3 pr-4 font-semibold text-[#20251F]">{u.name}</td>
                      <td className="py-3 pr-4 text-[#666B65]">{u.email}</td>
                      <td className="py-3 pr-4 capitalize">{u.role}</td>
                      <td className="py-3 pr-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          u.isActive ? 'bg-[#EDF7EE] text-[#1D6329]' : 'bg-[#FEECEB] text-[#B42318]'
                        }`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          disabled={togglingUserId === u._id || u._id === user?._id}
                          onClick={() => handleToggleUserStatus(u._id)}
                          className="text-xs font-semibold text-[#203F2D] hover:underline disabled:opacity-40 cursor-pointer"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
