import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { CartContext } from './cartContextInstance';
import { useAuth } from './useAuth';
import { getProductBySlugOrId } from '../data/products';
import { API_BASE_URL } from '../utils/api';

const CART_STORAGE_KEY = 'apnichai_cart';

export function CartProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [backendCartId, setBackendCartId] = useState(null);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.warn('Failed to save cart to localStorage:', err);
    }
  }, [items]);

  // Helper to format an item consistently
  const formatItem = useCallback((rawItem) => {
    const prod = rawItem.product || {};
    const size = (rawItem.size || 'medium').toLowerCase();
    const qty = Math.max(1, parseInt(rawItem.quantity, 10) || 1);

    let unitPrice = rawItem.unitPrice || prod.price || 0;
    if (Array.isArray(prod.sizes)) {
      const matched = prod.sizes.find(
        (s) => s.name?.toLowerCase() === size
      );
      if (matched && matched.price) {
        unitPrice = matched.price;
      }
    }

    const sizeLabel =
      rawItem.sizeLabel ||
      (size === 'small' ? 'Cutting (150ml)' : size === 'large' ? 'Kulhad (350ml)' : 'Regular (250ml)');

    const resolvedSlug = prod.slug || rawItem.slug || prod.id || prod.chaiType;
    const localFallback = getProductBySlugOrId(resolvedSlug);

    return {
      _id: rawItem._id || `local_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      product: {
        _id: prod._id || prod.id,
        id: prod.id || prod._id,
        name: prod.name || rawItem.name || 'Chai',
        image: prod.image || rawItem.image || localFallback?.image || '',
        slug: resolvedSlug || localFallback?.slug,
        chaiType: prod.chaiType || localFallback?.chaiType || 'chai',
        sizes: prod.sizes,
        isAvailable: prod.isAvailable !== false,
      },
      name: prod.name || rawItem.name || 'Chai',
      size,
      sizeLabel,
      quantity: qty,
      unitPrice,
      totalPrice: unitPrice * qty,
      customization: {
        sugar: rawItem.customization?.sugar || 'Regular Sugar',
        milk: rawItem.customization?.milk || 'Dairy Milk',
        spiceLevel: rawItem.customization?.spiceLevel || 'Medium',
      },
    };
  }, []);

  // Fetch cart from backend (and sync any local guest items if DB cart is empty)
  const fetchBackendCart = useCallback(async () => {
    if (!isAuthenticated || !token) return;

    try {
      const res = await fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (res.ok && data.success && data.cart) {
        setBackendCartId(data.cart._id);
        if (Array.isArray(data.cart.items) && data.cart.items.length > 0) {
          setItems(data.cart.items.map(formatItem));
        } else if (itemsRef.current.length > 0) {
          // Push guest cart items up to MongoDB cart
          let latestCart = null;
          for (const localItem of itemsRef.current) {
            const prodId = localItem.product?._id || localItem.product?.id;
            const isObjectId = typeof prodId === 'string' && /^[0-9a-fA-F]{24}$/.test(prodId);
            const pushRes = await fetch(`${API_BASE_URL}/cart`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                productId: isObjectId ? prodId : undefined,
                slug: localItem.product?.slug || localItem.product?.id,
                name: localItem.name,
                chaiType: localItem.product?.chaiType,
                size: localItem.size,
                quantity: localItem.quantity,
                customization: localItem.customization,
              }),
            });
            const pushData = await pushRes.json().catch(() => ({}));
            if (pushRes.ok && pushData.success && pushData.cart) {
              latestCart = pushData.cart;
            }
          }
          if (latestCart && Array.isArray(latestCart.items)) {
            setItems(latestCart.items.map(formatItem));
          }
        }
      }
    } catch (err) {
      console.warn('Backend cart fetch failed, using local cart:', err.message);
    }
  }, [isAuthenticated, token, formatItem]);

  useEffect(() => {
    let isMounted = true;
    if (isAuthenticated && token) {
      fetch(`${API_BASE_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .then(async (data) => {
          if (!isMounted || !data.success || !data.cart) return;
          setBackendCartId(data.cart._id);
          if (Array.isArray(data.cart.items) && data.cart.items.length > 0) {
            setItems(data.cart.items.map(formatItem));
          } else if (itemsRef.current.length > 0) {
            let latestCart = null;
            for (const localItem of itemsRef.current) {
              const prodId = localItem.product?._id || localItem.product?.id;
              const isObjectId = typeof prodId === 'string' && /^[0-9a-fA-F]{24}$/.test(prodId);
              const pushRes = await fetch(`${API_BASE_URL}/cart`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  productId: isObjectId ? prodId : undefined,
                  slug: localItem.product?.slug || localItem.product?.id,
                  name: localItem.name,
                  chaiType: localItem.product?.chaiType,
                  size: localItem.size,
                  quantity: localItem.quantity,
                  customization: localItem.customization,
                }),
              });
              const pushData = await pushRes.json().catch(() => ({}));
              if (pushRes.ok && pushData.success && pushData.cart) {
                latestCart = pushData.cart;
              }
            }
            if (isMounted && latestCart && Array.isArray(latestCart.items)) {
              setItems(latestCart.items.map(formatItem));
            }
          }
        })
        .catch((err) => {
          console.warn('Backend cart fetch failed, using local cart:', err.message);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, token, formatItem]);

  // Derived calculations aligned strictly with backend ordercontroller.js
  const itemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }, [items]);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  }, [items]);

  const FREE_DELIVERY_THRESHOLD = 199;
  const deliveryFee = useMemo(() => {
    if (subtotal === 0) return 0;
    return subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : 25;
  }, [subtotal]);

  const amountNeededForFreeDelivery = useMemo(() => {
    if (subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD) return 0;
    return FREE_DELIVERY_THRESHOLD - subtotal;
  }, [subtotal]);

  // Menu prices are tax-inclusive matching backend Order totalAmount = subtotal + deliveryFee
  const tax = 0;

  const totalAmount = useMemo(() => {
    return subtotal + deliveryFee + tax;
  }, [subtotal, deliveryFee, tax]);

  // Remove single item
  const removeFromCart = useCallback(async (itemId) => {
    setItems((prevItems) => prevItems.filter((item) => item._id !== itemId));

    const isObjectId = typeof itemId === 'string' && /^[0-9a-fA-F]{24}$/.test(itemId);
    if (isAuthenticated && token && isObjectId) {
      try {
        const res = await fetch(`${API_BASE_URL}/cart/item/${itemId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.success && data.cart) {
          setItems(data.cart.items.map(formatItem));
        }
      } catch (err) {
        console.warn('Backend remove item failed:', err.message);
      }
    }
  }, [isAuthenticated, token, formatItem]);

  // Add Item to Cart
  const addToCart = useCallback(async (productOrPayload) => {
    const formatted = formatItem(productOrPayload);
    const productId = formatted.product._id || formatted.product.id;
    const isObjectId = typeof productId === 'string' && /^[0-9a-fA-F]{24}$/.test(productId);

    setItems((prevItems) => {
      const existingIdx = prevItems.findIndex(
        (i) =>
          (i.product._id === productId || i.product.id === productId || i.product.slug === formatted.product.slug) &&
          i.size === formatted.size &&
          i.customization.sugar === formatted.customization.sugar &&
          i.customization.milk === formatted.customization.milk &&
          i.customization.spiceLevel === formatted.customization.spiceLevel
      );

      if (existingIdx > -1) {
        const copy = [...prevItems];
        const newQty = copy[existingIdx].quantity + formatted.quantity;
        copy[existingIdx] = {
          ...copy[existingIdx],
          quantity: newQty,
          totalPrice: copy[existingIdx].unitPrice * newQty,
        };
        return copy;
      }
      return [...prevItems, formatted];
    });

    const slug = formatted.product.slug || formatted.product.id;
    if (isAuthenticated && token && (isObjectId || slug)) {
      try {
        const res = await fetch(`${API_BASE_URL}/cart`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            productId: isObjectId ? productId : undefined,
            slug,
            name: formatted.name,
            chaiType: formatted.product.chaiType,
            size: formatted.size,
            quantity: formatted.quantity,
            customization: formatted.customization,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.cart) {
          setItems(data.cart.items.map(formatItem));
        }
      } catch (err) {
        console.warn('Backend cart add failed:', err.message);
      }
    }
  }, [formatItem, isAuthenticated, token]);

  // Update item quantity
  const updateQuantity = useCallback(async (itemId, newQty) => {
    const parsedQty = parseInt(newQty, 10);

    if (parsedQty <= 0) {
      removeFromCart(itemId);
      return;
    }

    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item._id === itemId) {
          return {
            ...item,
            quantity: parsedQty,
            totalPrice: item.unitPrice * parsedQty,
          };
        }
        return item;
      })
    );

    const isObjectId = typeof itemId === 'string' && /^[0-9a-fA-F]{24}$/.test(itemId);
    if (isAuthenticated && token && isObjectId) {
      try {
        const res = await fetch(`${API_BASE_URL}/cart/item/${itemId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ quantity: parsedQty }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.cart) {
          setItems(data.cart.items.map(formatItem));
        }
      } catch (err) {
        console.warn('Backend update quantity failed:', err.message);
      }
    }
  }, [isAuthenticated, token, formatItem, removeFromCart]);

  // Clear entire cart
  const clearCart = useCallback(async () => {
    setItems([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {}

    if (isAuthenticated && token) {
      try {
        await fetch(`${API_BASE_URL}/cart`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.warn('Backend clear cart failed:', err.message);
      }
    }
  }, [isAuthenticated, token]);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        deliveryFee,
        tax,
        totalAmount,
        freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
        amountNeededForFreeDelivery,
        backendCartId,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart: fetchBackendCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
