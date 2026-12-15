import React, { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './authContextInstance';
import { API_BASE_URL, formatApiError } from '../utils/api';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('apnichai_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('apnichai_token') || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    try {
      localStorage.removeItem('apnichai_token');
      localStorage.removeItem('apnichai_user');
    } catch {}
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((accessToken, userData) => {
    if (accessToken) {
      try {
        localStorage.setItem('apnichai_token', accessToken);
      } catch {}
      setToken(accessToken);
    }
    if (userData) {
      try {
        localStorage.setItem('apnichai_user', JSON.stringify(userData));
      } catch {}
      setUser(userData);
    }
  }, []);

  // Validate session on mount and attempt refresh-cookie rotation if access token expired
  useEffect(() => {
    let isMounted = true;

    async function loadUser() {
      if (!token) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include',
        });

        const data = await response.json();
        if (response.ok && data.success) {
          if (isMounted) {
            setUser(data.user);
            try {
              localStorage.setItem('apnichai_user', JSON.stringify(data.user));
            } catch {}
          }
        } else if (response.status === 401) {
          // Try rotating access token via HTTP-only refresh cookie
          const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
          });
          const refreshData = await refreshRes.json().catch(() => ({}));

          if (refreshRes.ok && refreshData.success && refreshData.accessToken) {
            const meRes = await fetch(`${API_BASE_URL}/auth/me`, {
              headers: { Authorization: `Bearer ${refreshData.accessToken}` },
              credentials: 'include',
            });
            const meData = await meRes.json().catch(() => ({}));
            if (isMounted && meRes.ok && meData.success) {
              persistSession(refreshData.accessToken, meData.user);
              return;
            }
          }
          if (isMounted) clearSession();
        } else if (isMounted) {
          clearSession();
        }
      } catch (err) {
        console.warn('Auth verification network error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadUser();
    return () => {
      isMounted = false;
    };
  }, [token, clearSession, persistSession]);

  // Login action
  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Invalid email or password.');
      }

      persistSession(data.accessToken, data.user);
      return { success: true, user: data.user, message: data.message };
    } catch (error) {
      return {
        success: false,
        message: formatApiError(error, 'Unable to sign in.'),
      };
    }
  };

  // Register action
  const register = async (name, email, phone, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, phone, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to create account.');
      }

      persistSession(data.accessToken, data.user);
      return { success: true, user: data.user, message: data.message };
    } catch (error) {
      return {
        success: false,
        message: formatApiError(error, 'Unable to create account.'),
      };
    }
  };

  // Set session directly (used by OTP login verification)
  const setAuthSession = useCallback((accessToken, userData) => {
    persistSession(accessToken, userData);
  }, [persistSession]);

  // Update user in context & localStorage after profile/preference/address changes
  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
    try {
      if (updatedUser) {
        localStorage.setItem('apnichai_user', JSON.stringify(updatedUser));
      } else {
        localStorage.removeItem('apnichai_user');
      }
    } catch (err) {
      console.warn('Failed to update user in localStorage:', err);
    }
  }, []);

  // Logout action
  const logout = async () => {
    try {
      if (token) {
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include',
        });
      }
    } catch (err) {
      console.warn('Logout error:', err);
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        updateUser,
        setAuthSession,
        apiBaseUrl: API_BASE_URL,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
