import axios from 'axios';

const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    // If opened on a mobile device via LAN IP (e.g. 10.72.6.239:5173), rewrite localhost -> current hostname
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envUrl)) {
        return envUrl.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)/i, `$1${host}`);
      }
    }
    return envUrl;
  }
  if (typeof window !== 'undefined') {
    // Development mode (Vite dev server usually runs on port 5173)
    if (window.location.port === '5173' || window.location.port === '3000') {
      const host = window.location.hostname || 'localhost';
      return `${window.location.protocol}//${host}:8000/api`;
    }
    // Production / Deployed environment on Hostinger or custom domain
    return `${window.location.origin}/api`;
  }
  return 'http://localhost:8000/api';
};

const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor to attach Bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ShopsFlow_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for authentication errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if invalid
      if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/staff')) {
        localStorage.removeItem('ShopsFlow_token');
        localStorage.removeItem('ShopsFlow_user');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
