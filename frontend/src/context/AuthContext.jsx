import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ShopsFlow_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('ShopsFlow_token'));
  const [loading, setLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(() => !localStorage.getItem('ShopsFlow_token'));

  useEffect(() => {
    if (token) {
      // Validate or refresh session
      api.get('/auth/me')
        .then(res => {
          if (res.data.user) {
            setUser(res.data.user);
            localStorage.setItem('ShopsFlow_user', JSON.stringify(res.data.user));
          }
        })
        .catch((err) => {
          // Token expired or invalid
          if (err.response?.status === 401 || err.response?.status === 403) {
            setToken(null);
            setUser(null);
            localStorage.removeItem('ShopsFlow_token');
            localStorage.removeItem('ShopsFlow_user');
          }
        })
        .finally(() => {
          setIsInitialized(true);
        });
    } else {
      setIsInitialized(true);
    }
  }, [token]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      const { token: authToken, user: authUser } = res.data;

      setToken(authToken);
      setUser(authUser);
      localStorage.setItem('ShopsFlow_token', authToken);
      localStorage.setItem('ShopsFlow_user', JSON.stringify(authUser));

      return { success: true, user: authUser };
    } catch (error) {
      const msg = error.response?.data?.message || 'Login failed. Please check credentials.';
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  // Open shop onboarding for any retailer or super admin
  const registerShop = async (shopData) => {
    setLoading(true);
    try {
      const res = await api.post('/onboard', shopData);
      const { shop, owner, initial_password, token: newToken, user: newUser, deferred_onboarding: deferred } = res.data;

      // If NOT deferred (e.g. trial/manual) and NOT logged in as super admin, authenticate immediately
      if (!deferred && user?.role !== 'super_admin' && newToken && newUser) {
        setToken(newToken);
        setUser(newUser);
        localStorage.setItem('ShopsFlow_token', newToken);
        localStorage.setItem('ShopsFlow_user', JSON.stringify(newUser));
      }

      return {
        success: true,
        deferred_onboarding: Boolean(deferred),
        shop,
        owner,
        subscription: res.data.subscription || shop?.subscription || null,
        payment: res.data.payment || null,
        payu_checkout: res.data.payu_checkout || null,
        initial_password,
        user: newUser || owner,
        token: newToken,
      };
    } catch (error) {
      const msg = error.response?.data?.message || 'Onboarding failed. Please review your store details.';
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const switchShop = async (shopId) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/switch-shop', { shop_id: shopId });
      const currentShop = res.data?.current_shop;

      setUser(prev => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          current_shop_id: shopId,
          current_shop: currentShop,
          ...(prev.role === 'super_admin' ? { shops: currentShop ? [currentShop] : [] } : {}),
        };
        localStorage.setItem('ShopsFlow_user', JSON.stringify(updated));
        return updated;
      });

      return { success: true, current_shop: currentShop };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Failed to switch shop.' };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post('/auth/logout');
      }
    } catch (e) {
      // Ignore
    } finally {
      setToken(null);
      setUser(null);
      localStorage.removeItem('ShopsFlow_token');
      localStorage.removeItem('ShopsFlow_user');
    }
  };

  // Demo auto-login helper for instant 1-click testing
  const quickLoginAs = async (role) => {
    const credentials = {
      staff: { email: 'staff@example.com', password: 'password' },
      manager: { email: 'amit@example.com', password: 'password' },
      owner: { email: 'shopowner@example.com', password: 'password' },
      super_admin: { email: 'admin@ShopsFlow.com', password: 'password' },
    };

    const creds = credentials[role] || credentials.staff;
    return await login(creds.email, creds.password);
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      isInitialized,
      login,
      registerShop,
      switchShop,
      logout,
      quickLoginAs,
      isAuthenticated: !!token && !!user,
      isStaff: user && ['staff', 'manager', 'shop_owner', 'super_admin'].includes(user.role),
      isAdmin: user && ['shop_owner', 'manager', 'super_admin'].includes(user.role),
      isSuperAdmin: user && user.role === 'super_admin',
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
