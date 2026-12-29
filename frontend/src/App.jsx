import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CustomerProvider } from './context/CustomerContext';
import { ThemeProvider } from './context/ThemeContext';
import LandingPage from './pages/LandingPage';
import CustomerPortal from './pages/CustomerPortal';
import CustomerRequestTracking from './pages/CustomerRequestTracking';
import PublicBillView from './pages/PublicBillView';
import PayUStatusPage from './pages/PayUStatusPage';
import StaffDashboard from './pages/StaffDashboard';
import AdminDashboard from './pages/AdminDashboard';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import LoginPage from './pages/LoginPage';
import LegalPage from './pages/LegalPage';
import ProtectedRoute from './components/ProtectedRoute';
import { getSubdomainSlug } from './utils/subdomain';

export default function App() {
  const subdomainShopSlug = getSubdomainSlug();

  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <CustomerProvider>
            <div className="min-h-screen w-full bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-200 overflow-x-hidden">
            <Routes>
              {/* If accessed via subdomain (e.g. amits-wear.shopsflow.in), render that shop at root / */}
              {subdomainShopSlug ? (
                <>
                  <Route path="/" element={<CustomerPortal defaultShopSlug={subdomainShopSlug} />} />
                  <Route path="/request/:requestNumber" element={<CustomerRequestTracking defaultShopSlug={subdomainShopSlug} />} />
                </>
              ) : (
                /* Marketing Website for main domain (shopsflow.in) */
                <Route path="/" element={<LandingPage />} />
              )}

              {/* Customer Mobile Experiences (available via both /shop/:shopSlug and /shops/:shopSlug) */}
              <Route path="/shop/:shopSlug" element={<CustomerPortal />} />
              <Route path="/shops/:shopSlug" element={<CustomerPortal />} />
              <Route path="/shop/:shopSlug/request/:requestNumber" element={<CustomerRequestTracking />} />
              <Route path="/shops/:shopSlug/request/:requestNumber" element={<CustomerRequestTracking />} />

              {/* Digital Customer Bill Copy / Online Receipt Memo */}
              <Route path="/bill/:identifier" element={<PublicBillView />} />
              <Route path="/receipt/:identifier" element={<PublicBillView />} />
              <Route path="/invoice/:identifier" element={<PublicBillView />} />

              {/* PayU Gateway Callback Receipt Status */}
              <Route path="/payment/payu/status" element={<PayUStatusPage />} />

              {/* Staff Portal Experience */}
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={['staff', 'manager', 'shop_owner', 'super_admin', 'cashier']}>
                    <StaffDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Shop Owner / Manager Experience */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['shop_owner', 'manager', 'super_admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Super Admin Platform Experience */}
              <Route
                path="/super-admin"
                element={
                  <ProtectedRoute allowedRoles={['super_admin']}>
                    <SuperAdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Authentication Terminal */}
              <Route path="/login" element={<LoginPage />} />

              {/* Legal & Meta App Verification Pages */}
              <Route path="/privacy-policy" element={<LegalPage type="privacy" />} />
              <Route path="/terms" element={<LegalPage type="terms" />} />
              <Route path="/data-deletion" element={<LegalPage type="deletion" />} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </CustomerProvider>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
