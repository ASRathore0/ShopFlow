import api from './api';

export const superAdminService = {
  getDashboard: async () => {
    const res = await api.get('/super-admin/dashboard');
    return res.data;
  },
  getShops: async () => {
    const res = await api.get('/super-admin/shops');
    return res.data;
  },
  getShop: async (id) => {
    const res = await api.get(`/super-admin/shops/${id}`);
    return res.data;
  },
  createShop: async (data) => {
    const res = await api.post('/super-admin/shops', data);
    return res.data;
  },
  updateShop: async (id, data) => {
    const res = await api.put(`/super-admin/shops/${id}`, data);
    return res.data;
  },
  updatePlan: async (id, planId, status = 'active', billingCycle = '3_months') => {
    const res = await api.put(`/super-admin/shops/${id}/plan`, {
      plan_id: planId,
      status,
      billing_cycle: billingCycle,
    });
    return res.data;
  },
  toggleShopStatus: async (id) => {
    const res = await api.put(`/super-admin/shops/${id}/toggle-status`);
    return res.data;
  },
  toggleShopBilling: async (id) => {
    const res = await api.put(`/super-admin/shops/${id}/toggle-billing`);
    return res.data;
  },
  toggleShopSoundbox: async (id) => {
    const res = await api.put(`/super-admin/shops/${id}/toggle-soundbox`);
    return res.data;
  },
  getWhatsAppConfig: async (shopId) => {
    const res = await api.get(`/super-admin/shops/${shopId}/whatsapp-config`);
    return res.data;
  },
  updateWhatsAppConfig: async (shopId, data) => {
    const res = await api.put(`/super-admin/shops/${shopId}/whatsapp-config`, data);
    return res.data;
  },
  testWhatsAppConfig: async (shopId, data) => {
    const res = await api.post(`/super-admin/shops/${shopId}/whatsapp-test`, data);
    return res.data;
  },
  deleteShop: async (id) => {
    const res = await api.delete(`/super-admin/shops/${id}`);
    return res.data;
  },
  getShopCredentials: async (shopId) => {
    const res = await api.get(`/super-admin/shops/${shopId}/credentials`);
    return res.data;
  },
  createShopCredential: async (shopId, data) => {
    const res = await api.post(`/super-admin/shops/${shopId}/credentials`, data);
    return res.data;
  },
  resetOwnerPassword: async (id, newPassword, userId = null) => {
    const payload = { password: newPassword };
    if (userId) payload.user_id = userId;
    const res = await api.post(`/super-admin/shops/${id}/reset-owner-password`, payload);
    return res.data;
  },
  getPlans: async () => {
    const res = await api.get('/super-admin/plans');
    return res.data;
  },
  getUsers: async () => {
    const res = await api.get('/super-admin/users');
    return res.data;
  },
  getPayUGatewayConfig: async () => {
    const res = await api.get('/super-admin/payment-gateway/payu');
    return res.data;
  },
  updatePayUGatewayConfig: async (data) => {
    const res = await api.put('/super-admin/payment-gateway/payu', data);
    return res.data;
  },
  testPayUGatewayConfig: async (data = {}) => {
    const res = await api.post('/super-admin/payment-gateway/payu/test', data);
    return res.data;
  },
  getCoupons: async () => {
    const res = await api.get('/super-admin/coupons');
    return res.data;
  },
  createCoupon: async (data) => {
    const res = await api.post('/super-admin/coupons', data);
    return res.data;
  },
  updateCoupon: async (id, data) => {
    const res = await api.put(`/super-admin/coupons/${id}`, data);
    return res.data;
  },
  toggleCoupon: async (id) => {
    const res = await api.post(`/super-admin/coupons/${id}/toggle`);
    return res.data;
  },
  deleteCoupon: async (id) => {
    const res = await api.delete(`/super-admin/coupons/${id}`);
    return res.data;
  },
  getLiveDemoUrl: async () => {
    const res = await api.get('/super-admin/settings/live-demo');
    return res.data;
  },
  updateLiveDemoUrl: async (live_demo_url) => {
    const res = await api.put('/super-admin/settings/live-demo', { live_demo_url });
    return res.data;
  },
};
