import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Store, Users, TrendingUp, CheckCircle2,
  Plus, Search, BarChart3, AlertCircle, Layers,
  ExternalLink, X, Sun, Moon, LogOut, RefreshCw,
  Edit3, Trash2, Zap, KeyRound, Power, Sparkles,
  Receipt, MessageSquare, Volume2, CreditCard, Tag,
  LayoutDashboard, ArrowUpRight, IndianRupee, Loader2,
  Check, ChevronRight
} from 'lucide-react';
import { superAdminService } from '../services/superAdminService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import OnboardShopModal from '../components/OnboardShopModal';
import EditShopModal from '../components/EditShopModal';
import ManagePlanModal from '../components/ManagePlanModal';
import DeleteShopModal from '../components/DeleteShopModal';
import ResetOwnerPasswordModal from '../components/ResetOwnerPasswordModal';
import ManageWhatsAppConfigModal from '../components/ManageWhatsAppConfigModal';
import ManagePayUGatewayModal from '../components/ManagePayUGatewayModal';
import ManageCouponsModal from '../components/ManageCouponsModal';

const CHART_COLORS = ['#2563EB', '#4F46E5', '#7C3AED', '#059669', '#D97706'];

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'stores', label: 'Stores & Tenants', icon: Store },
  { id: 'coupons', label: 'Coupons', icon: Tag, action: 'coupons' },
  { id: 'payu', label: 'PayU Gateway', icon: CreditCard, action: 'payu' },
];

export default function SuperAdminDashboard() {
  const { user, switchShop, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [activeNav, setActiveNav] = useState('overview');
  const [data, setData] = useState(null);
  const [shops, setShops] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, suspended

  // Modals
  const [showCreateShop, setShowCreateShop] = useState(false);
  const [editShop, setEditShop] = useState(null);
  const [planShop, setPlanShop] = useState(null);
  const [deleteShop, setDeleteShop] = useState(null);
  const [resetPassShop, setResetPassShop] = useState(null);
  const [whatsAppShop, setWhatsAppShop] = useState(null);
  const [showPayUModal, setShowPayUModal] = useState(false);
  const [showCouponsModal, setShowCouponsModal] = useState(false);
  const [showDemoUrlModal, setShowDemoUrlModal] = useState(false);
  const [liveDemoUrl, setLiveDemoUrl] = useState('/shop/abc-electronics');
  const [demoUrlInput, setDemoUrlInput] = useState('/shop/abc-electronics');
  const [savingDemoUrl, setSavingDemoUrl] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const loadData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [dashRes, shopsRes, plansRes, demoRes] = await Promise.all([
        superAdminService.getDashboard(),
        superAdminService.getShops(),
        superAdminService.getPlans(),
        superAdminService.getLiveDemoUrl().catch(() => null),
      ]);
      if (dashRes?.data) setData(dashRes.data);
      if (shopsRes?.data) setShops(shopsRes.data || []);
      if (plansRes?.data) setPlans(plansRes.data || []);
      if (demoRes?.data?.live_demo_url) {
        setLiveDemoUrl(demoRes.data.live_demo_url);
        setDemoUrlInput(demoRes.data.live_demo_url);
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to load super admin data', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  const handleNavClick = (item) => {
    if (item.action === 'coupons') {
      setShowCouponsModal(true);
      return;
    }
    if (item.action === 'payu') {
      setShowPayUModal(true);
      return;
    }
    setActiveNav(item.id);
  };

  const handleManageShop = async (shop) => {
    try {
      await switchShop(shop.id);
      navigate('/admin');
    } catch (err) {
      console.error('Failed to switch shop:', err);
      showToast('Could not switch to store context', 'error');
    }
  };

  const handleToggleStatus = async (shop) => {
    try {
      const res = await superAdminService.toggleShopStatus(shop.id);
      if (res?.status === 'success') {
        showToast(res.message);
        loadData(true);
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to update store status', 'error');
    }
  };

  const handleToggleBilling = async (shop) => {
    try {
      const res = await superAdminService.toggleShopBilling(shop.id);
      if (res?.status === 'success') {
        showToast(res.message);
        loadData(true);
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to toggle billing feature for this store', 'error');
    }
  };

  const handleToggleSoundbox = async (shop) => {
    try {
      const res = await superAdminService.toggleShopSoundbox(shop.id);
      if (res?.status === 'success') {
        showToast(res.message);
        loadData(true);
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to toggle Direct Soundbox Sync for this store', 'error');
    }
  };

  const metrics = data?.metrics || {
    total_shops: shops.length || 0,
    active_shops: shops.filter((s) => s.is_active).length || 0,
    total_customers: 0,
    requests_today: 0,
    active_staff: 0,
    monthly_revenue: 0,
    total_users: 0,
  };

  const suspendedCount = Math.max(0, (metrics.total_shops || shops.length) - (metrics.active_shops || shops.filter((s) => s.is_active).length));
  const billingEnabledCount = useMemo(() => shops.filter((s) => s.billing_enabled).length, [shops]);
  const soundboxEnabledCount = useMemo(() => shops.filter((s) => s.soundbox_enabled).length, [shops]);

  const planChartData = useMemo(() => {
    const counts = {};
    shops.forEach((s) => {
      const name = s.subscription?.plan?.name || 'Trial / Free';
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [shops]);

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.email && s.email.toLowerCase().includes(q));
      const matchesCategory =
        selectedCategory === 'all' || (s.shop_type || '').toLowerCase() === selectedCategory.toLowerCase();
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && s.is_active) ||
        (statusFilter === 'suspended' && !s.is_active);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [shops, searchQuery, selectedCategory, statusFilter]);

  const formatCurrency = (val) => {
    const num = parseFloat(val || 0);
    return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  };

  const ToggleSwitch = ({ checked, onClick, activeColor = 'bg-blue-600', title }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={Boolean(checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-zinc-900 ${
        checked ? activeColor : 'bg-slate-200 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#08090C] text-slate-900 dark:text-zinc-100 font-sans transition-colors duration-200 relative">
      {/* Subtle Ambient Executive Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-blue-500/[0.06] dark:bg-blue-600/[0.08] blur-3xl" />
        <div className="absolute -top-24 right-0 w-[460px] h-[460px] rounded-full bg-indigo-500/[0.05] dark:bg-indigo-600/[0.07] blur-3xl" />
      </div>

      <div className="relative z-10 flex min-h-screen">
        {/* DESKTOP LEFT SIDEBAR */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white/90 dark:bg-[#0D0E12]/95 backdrop-blur-xl border-r border-slate-200/80 dark:border-zinc-800/80 z-30">
          {/* Brand Header */}
          <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100 dark:border-zinc-800/80">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/25 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm tracking-tight text-slate-900 dark:text-white">
                  ShopsFlow
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  Admin
                </span>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                Central Cloud Console
              </p>
            </div>
          </div>

          {/* Primary Action */}
          <div className="p-4">
            <button
              type="button"
              onClick={() => setShowCreateShop(true)}
              className="w-full py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Onboard New Store</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Platform
            </p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !item.action && activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 font-bold'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-zinc-500'}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'stores' && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${isActive ? 'bg-blue-600/15 text-blue-700 dark:text-blue-300' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
                      {shops.length}
                    </span>
                  )}
                  {item.action && (
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 opacity-70" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Footer / Account */}
          <div className="p-3 border-t border-slate-100 dark:border-zinc-800/80 space-y-2">
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/60 dark:border-zinc-800">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                {(user?.name || 'S').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user?.name || 'Super Admin'}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate font-mono">
                  {user?.email || 'admin@shopsflow.com'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
          {/* Top Command Bar */}
          <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-[#08090C]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-zinc-800/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Mobile Brand Mark */}
              <div className="lg:hidden w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                  {activeNav === 'overview' ? 'Executive Overview' : 'Stores & Tenants'}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 hidden sm:block truncate">
                  Manage multi-tenant stores, subscriptions, coupons, and payment gateways
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing}
                title="Refresh metrics & stores"
                className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setShowCouponsModal(true)}
                className="hidden sm:inline-flex py-2 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-violet-400 dark:hover:border-violet-500/50 text-slate-700 dark:text-zinc-200 text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                <span>Coupons</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPayUModal(true)}
                className="hidden sm:inline-flex py-2 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-emerald-400 dark:hover:border-emerald-500/50 text-slate-700 dark:text-zinc-200 text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>PayU</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCreateShop(true)}
                className="py-2 px-3 sm:px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-blue-600/20 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">New Store</span>
              </button>

              {/* Mobile theme + logout */}
              <button
                type="button"
                onClick={toggleTheme}
                className="lg:hidden p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-500 cursor-pointer"
                title="Toggle theme"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Mobile Horizontal Nav Strip (Removed in favor of native bottom dock below) */}

          {/* Main Workspace */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6 pb-24 lg:pb-12">
            {loading ? (
              <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
                <p className="text-xs font-semibold">Loading platform console...</p>
              </div>
            ) : (
              <>
                {/* KPI STATS ROW */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                  {/* Total Stores */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Total Stores
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Store className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                        {metrics.total_shops}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {metrics.active_shops} active
                      </span>
                      {suspendedCount > 0 && (
                        <span className="text-slate-400">· {suspendedCount} paused</span>
                      )}
                    </div>
                  </div>

                  {/* Revenue */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Revenue
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <IndianRupee className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                        {formatCurrency(metrics.monthly_revenue)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Monthly subscriptions</span>
                    </div>
                  </div>

                  {/* Customer Visits */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Customers
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                        <Users className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                        {Number(metrics.total_customers || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                      Shoppers across all stores
                    </div>
                  </div>

                  {/* Requests Today */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Requests Today
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <Layers className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                        {Number(metrics.requests_today || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{billingEnabledCount} POS &middot; {soundboxEnabledCount} Soundbox</span>
                    </div>
                  </div>
                </div>

                {/* OVERVIEW ANALYTICS & QUICK ACTIONS */}
                {activeNav === 'overview' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Plan Distribution Chart */}
                    <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                            <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            <span>Stores by Subscription Plan</span>
                          </h2>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                            Live tenant distribution across active tiers
                          </p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                          Live
                        </span>
                      </div>

                      {planChartData.length === 0 ? (
                        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                          No store subscription data yet.
                        </div>
                      ) : (
                        <div className="h-48 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={planChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272A' : '#E2E8F0'} vertical={false} />
                              <XAxis
                                dataKey="name"
                                tick={{ fontSize: 11, fill: isDark ? '#A1A1AA' : '#64748B', fontWeight: 600 }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                allowDecimals={false}
                                tick={{ fontSize: 11, fill: isDark ? '#71717A' : '#94A3B8' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <Tooltip
                                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                                contentStyle={{
                                  backgroundColor: isDark ? '#18181B' : '#FFFFFF',
                                  borderColor: isDark ? '#27272A' : '#E2E8F0',
                                  borderRadius: '12px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                }}
                              />
                              <Bar dataKey="count" name="Stores" radius={[8, 8, 0, 0]} maxBarSize={52}>
                                {planChartData.map((_, idx) => (
                                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>

                    {/* Quick Command Panel */}
                    <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm flex flex-col justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-black text-slate-900 dark:text-white">
                          Quick Controls
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          Jump directly to key platform operations
                        </p>
                      </div>

                      <div className="space-y-2 flex-1">
                        <button
                          type="button"
                          onClick={() => setShowCreateShop(true)}
                          className="w-full p-3 rounded-xl bg-slate-50 hover:bg-blue-50 dark:bg-zinc-900/70 dark:hover:bg-blue-950/30 border border-slate-200/70 dark:border-zinc-800 hover:border-blue-300 dark:hover:border-blue-800 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                              <Plus className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white">Onboard Store</div>
                              <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">With PayU, trial, or skip payment</div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowCouponsModal(true)}
                          className="w-full p-3 rounded-xl bg-slate-50 hover:bg-violet-50 dark:bg-zinc-900/70 dark:hover:bg-violet-950/30 border border-slate-200/70 dark:border-zinc-800 hover:border-violet-300 dark:hover:border-violet-800 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
                              <Tag className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white">Manage Coupons</div>
                              <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">Generate, limit &amp; expire codes</div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowPayUModal(true)}
                          className="w-full p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-zinc-900/70 dark:hover:bg-emerald-950/30 border border-slate-200/70 dark:border-zinc-800 hover:border-emerald-300 dark:hover:border-emerald-800 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <CreditCard className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white">PayU Gateway</div>
                              <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">Merchant key, salt &amp; live mode</div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDemoUrlInput(liveDemoUrl);
                            setShowDemoUrlModal(true);
                          }}
                          className="w-full p-3 rounded-xl bg-slate-50 hover:bg-indigo-50 dark:bg-zinc-900/70 dark:hover:bg-indigo-950/30 border border-slate-200/70 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-800 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                              <ExternalLink className="w-4 h-4" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white">Hero Live Demo URL</div>
                              <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate font-mono">{liveDemoUrl}</div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* STORES & TENANTS REGISTRY */}
                <section className="rounded-2xl bg-white dark:bg-[#111216] border border-slate-200/80 dark:border-zinc-800/80 shadow-sm overflow-hidden">
                  {/* Toolbar */}
                  <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800/80 flex flex-col gap-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span>Stores &amp; Tenants</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 tabular-nums">
                            {filteredShops.length} / {shops.length}
                          </span>
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Click any toggle to instantly enable/disable modules or switch into a store&apos;s admin panel.
                        </p>
                      </div>

                      {/* Status Segmented Filter */}
                      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 self-start">
                        {[
                          { id: 'all', label: 'All' },
                          { id: 'active', label: 'Active' },
                          { id: 'suspended', label: 'Paused' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setStatusFilter(tab.id)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                              statusFilter === tab.id
                                ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          placeholder="Search by store name, slug, or email..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="px-3 py-2 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-700 dark:text-zinc-300 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                      >
                        <option value="all">All Categories</option>
                        <option value="electronics">Electronics</option>
                        <option value="clothing">Clothing &amp; Fashion</option>
                        <option value="footwear">Footwear</option>
                        <option value="groceries">Groceries</option>
                        <option value="furniture">Furniture</option>
                        <option value="general">General Retail</option>
                      </select>
                    </div>
                  </div>

                  {/* MOBILE CARDS VIEW */}
                  <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 md:hidden">
                    {filteredShops.length === 0 ? (
                      <div className="p-10 text-center text-xs text-slate-400 dark:text-zinc-500">
                        No stores match your filters.
                      </div>
                    ) : (
                      filteredShops.map((s) => {
                        const planName = s.subscription?.plan?.name || 'No Plan';
                        const planPrice = s.subscription?.plan?.price ? formatCurrency(s.subscription.plan.price) : 'Free';
                        const ownerUser = s.users?.find((u) => (u.pivot?.role || u.role) === 'shop_owner') || s.users?.[0];
                        return (
                          <div key={s.id} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                                  {s.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">{s.name}</div>
                                  <div className="text-[11px] font-mono text-slate-400 truncate">/shop/{s.slug}</div>
                                  {ownerUser?.email && (
                                    <div className="text-[10px] font-mono text-slate-500 truncate">{ownerUser.email}</div>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(s)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                                  s.is_active
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                                }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${s.is_active ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                <span>{s.is_active ? 'Active' : 'Paused'}</span>
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-semibold capitalize">
                                {s.shop_type || 'General'}
                              </span>
                              <button
                                type="button"
                                onClick={() => setPlanShop(s)}
                                className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200/70 dark:border-blue-500/20 font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Zap className="w-3 h-3" />
                                <span>{planName} ({planPrice})</span>
                              </button>
                              <span className="text-slate-500 dark:text-zinc-400">
                                {s.products_count || 0} items &middot; {s.employees_count || 0} staff
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-100 dark:border-zinc-800">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                                <span className="flex items-center gap-1"><Receipt className="w-3 h-3 text-indigo-500" /> POS</span>
                                <ToggleSwitch checked={s.billing_enabled} onClick={() => handleToggleBilling(s)} activeColor="bg-indigo-600" title="Toggle POS Billing" />
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                                <span className="flex items-center gap-1"><Volume2 className="w-3 h-3 text-purple-500" /> Soundbox</span>
                                <ToggleSwitch checked={s.soundbox_enabled} onClick={() => handleToggleSoundbox(s)} activeColor="bg-purple-600" title="Toggle Soundbox" />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => handleManageShop(s)}
                                className="py-2 px-3 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Store className="w-3.5 h-3.5" />
                                <span>Manage Store</span>
                              </button>
                              <a
                                href={`/shop/${s.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5"
                              >
                                <span>Storefront</span>
                                <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                              </a>
                            </div>

                            <div className="grid grid-cols-5 gap-1.5">
                              <button type="button" onClick={() => setEditShop(s)} className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer">
                                <Edit3 className="w-3.5 h-3.5" /><span>Edit</span>
                              </button>
                              <button type="button" onClick={() => setWhatsAppShop(s)} className="p-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer">
                                <MessageSquare className="w-3.5 h-3.5" /><span>WA</span>
                              </button>
                              <button type="button" onClick={() => setPlanShop(s)} className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer">
                                <Zap className="w-3.5 h-3.5 text-indigo-500" /><span>Plan</span>
                              </button>
                              <button type="button" onClick={() => setResetPassShop(s)} className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer">
                                <KeyRound className="w-3.5 h-3.5 text-amber-500" /><span>Login</span>
                              </button>
                              <button type="button" onClick={() => setDeleteShop(s)} className="p-2 rounded-xl bg-rose-50/80 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-[10px] font-bold flex flex-col items-center gap-0.5 cursor-pointer">
                                <Trash2 className="w-3.5 h-3.5" /><span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* DESKTOP TABLE VIEW */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 dark:bg-zinc-900/60 text-slate-500 dark:text-zinc-400 border-b border-slate-100 dark:border-zinc-800/80 font-bold uppercase tracking-wider text-[10px]">
                        <tr>
                          <th className="py-3.5 px-5">Store</th>
                          <th className="py-3.5 px-3">Plan</th>
                          <th className="py-3.5 px-3">Usage</th>
                          <th className="py-3.5 px-3">Status</th>
                          <th className="py-3.5 px-3 text-center">POS</th>
                          <th className="py-3.5 px-3 text-center">Soundbox</th>
                          <th className="py-3.5 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                        {filteredShops.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="py-12 text-center text-slate-400 dark:text-zinc-500">
                              No stores found matching your filters.
                            </td>
                          </tr>
                        ) : (
                          filteredShops.map((s) => {
                            const planName = s.subscription?.plan?.name || 'No Plan';
                            const planPrice = s.subscription?.plan?.price ? formatCurrency(s.subscription.plan.price) : 'Free';
                            const ownerUser = s.users?.find((u) => (u.pivot?.role || u.role) === 'shop_owner') || s.users?.[0];
                            const hasWa = s.whatsapp_provider && s.whatsapp_provider !== 'none';

                            return (
                              <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/30 transition-colors">
                                <td className="py-3.5 px-5">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/15">
                                      {s.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-extrabold text-slate-900 dark:text-white truncate">{s.name}</span>
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[9px] font-bold uppercase text-slate-500 dark:text-zinc-400">
                                          {s.shop_type || 'General'}
                                        </span>
                                      </div>
                                      <div className="text-[11px] font-mono text-slate-400 dark:text-zinc-500 truncate">
                                        /shop/{s.slug}{ownerUser?.email ? ` · ${ownerUser.email}` : ''}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setPlanShop(s)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-200/60 dark:border-blue-500/20 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Change subscription plan"
                                  >
                                    <span>{planName}</span>
                                    <span className="opacity-60">&middot; {planPrice}</span>
                                  </button>
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <div className="font-bold text-slate-800 dark:text-zinc-200 tabular-nums">
                                    {s.products_count || 0} <span className="font-normal text-slate-400">items</span> &middot; {s.employees_count || 0} <span className="font-normal text-slate-400">staff</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 tabular-nums">
                                    {s.customer_requests_count || 0} requests
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(s)}
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      s.is_active
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                                    }`}
                                    title="Toggle store active / suspended"
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${s.is_active ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                    <span>{s.is_active ? 'Active' : 'Paused'}</span>
                                  </button>
                                </td>

                                <td className="py-3.5 px-3 text-center">
                                  <div className="flex justify-center">
                                    <ToggleSwitch
                                      checked={s.billing_enabled}
                                      onClick={() => handleToggleBilling(s)}
                                      activeColor="bg-indigo-600"
                                      title="Toggle POS Billing module"
                                    />
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-center">
                                  <div className="flex justify-center">
                                    <ToggleSwitch
                                      checked={s.soundbox_enabled}
                                      onClick={() => handleToggleSoundbox(s)}
                                      activeColor="bg-purple-600"
                                      title="Toggle Direct Soundbox Sync"
                                    />
                                  </div>
                                </td>

                                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleManageShop(s)}
                                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer mr-1"
                                      title="Open Store Admin Panel"
                                    >
                                      <span>Manage</span>
                                      <ArrowUpRight className="w-3 h-3" />
                                    </button>
                                    <a
                                      href={`/shop/${s.slug}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                      title="Open Storefront"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => setWhatsAppShop(s)}
                                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                        hasWa
                                          ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100'
                                          : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                                      }`}
                                      title={`WhatsApp Gateway: ${hasWa ? s.whatsapp_provider.toUpperCase() : 'Manual'}`}
                                    >
                                      <MessageSquare className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditShop(s)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                      title="Edit Store Details"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setResetPassShop(s)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors cursor-pointer"
                                      title="Manage Login Credentials"
                                    >
                                      <KeyRound className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteShop(s)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                                      title="Delete Store"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </main>
        </div>
      </div>

      {/* MOBILE NATIVE BOTTOM NAVIGATION DOCK */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0D0E12]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-zinc-800/80 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)]"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveNav('overview')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
              activeNav === 'overview'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-zinc-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveNav('stores')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
              activeNav === 'stores'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-zinc-400'
            }`}
          >
            <Store className="w-5 h-5" />
            <span>Stores</span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setShowCreateShop(true)}
              aria-label="Onboard new store"
              className="-mt-6 w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/35 ring-4 ring-white dark:ring-[#0D0E12] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCouponsModal(true)}
            className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-bold text-slate-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer"
          >
            <Tag className="w-5 h-5" />
            <span>Coupons</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPayUModal(true)}
            className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[10px] font-bold text-slate-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
          >
            <CreditCard className="w-5 h-5" />
            <span>PayU</span>
          </button>
        </div>
      </nav>

      {/* MODALS (100% preserved) */}
      <OnboardShopModal
        isOpen={showCreateShop}
        onClose={() => {
          setShowCreateShop(false);
          loadData(true);
        }}
      />

      <EditShopModal
        isOpen={Boolean(editShop)}
        shop={editShop}
        onClose={() => setEditShop(null)}
        onSuccess={(updatedShop, msg) => {
          showToast(msg || 'Store updated successfully!');
          loadData(true);
        }}
      />

      <ManagePlanModal
        isOpen={Boolean(planShop)}
        shop={planShop}
        plans={plans}
        onClose={() => setPlanShop(null)}
        onSuccess={(updatedShop, msg) => {
          showToast(msg || 'Subscription plan updated successfully!');
          loadData(true);
        }}
      />

      <DeleteShopModal
        isOpen={Boolean(deleteShop)}
        shop={deleteShop}
        onClose={() => setDeleteShop(null)}
        onSuccess={(deletedId, msg) => {
          showToast(msg || 'Store permanently deleted.');
          loadData(true);
        }}
      />

      <ResetOwnerPasswordModal
        isOpen={Boolean(resetPassShop)}
        shop={resetPassShop}
        onClose={() => setResetPassShop(null)}
        onSuccess={(msg) => {
          showToast(msg || 'Credentials updated successfully!');
          loadData(true);
        }}
      />

      <ManageWhatsAppConfigModal
        isOpen={Boolean(whatsAppShop)}
        shop={whatsAppShop}
        onClose={() => setWhatsAppShop(null)}
        onSaved={() => {
          showToast('WhatsApp gateway configuration updated.');
          loadData(true);
        }}
      />

      <ManagePayUGatewayModal
        isOpen={showPayUModal}
        onClose={() => setShowPayUModal(false)}
        onSaved={(msg) => showToast(msg || 'PayU gateway updated!')}
      />

      <ManageCouponsModal
        isOpen={showCouponsModal}
        onClose={() => setShowCouponsModal(false)}
        onNotify={(msg, type = 'success') => showToast(msg, type)}
      />

      {/* Marketing Hero Live Demo URL Modal */}
      {showDemoUrlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 dark:bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Hero Live Demo URL
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Choose which store or URL opens when visitors click &ldquo;Live Demo&rdquo; on the marketing site.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoUrlModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Quick Pick an Onboarded Store
                </label>
                <select
                  value={shops.some((s) => `/shop/${s.slug}` === demoUrlInput) ? demoUrlInput : ''}
                  onChange={(e) => {
                    if (e.target.value) setDemoUrlInput(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="">-- Select a store (optional) --</option>
                  {shops.map((s) => (
                    <option key={s.id} value={`/shop/${s.slug}`}>
                      {s.name} (/shop/{s.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Demo URL or Path *
                </label>
                <input
                  type="text"
                  value={demoUrlInput}
                  onChange={(e) => setDemoUrlInput(e.target.value)}
                  placeholder="/shop/abc-electronics or https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowDemoUrlModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDemoUrl || !demoUrlInput.trim()}
                onClick={async () => {
                  setSavingDemoUrl(true);
                  try {
                    const res = await superAdminService.updateLiveDemoUrl(demoUrlInput.trim());
                    if (res?.data?.live_demo_url) {
                      setLiveDemoUrl(res.data.live_demo_url);
                      setDemoUrlInput(res.data.live_demo_url);
                    }
                    showToast(res?.message || 'Hero Live Demo URL updated!');
                    setShowDemoUrlModal(false);
                  } catch (err) {
                    showToast(err?.response?.data?.message || 'Failed to update demo URL', 'error');
                  } finally {
                    setSavingDemoUrl(false);
                  }
                }}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingDemoUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Save URL</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Crisp Non-Bouncing Feedback Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 left-4 sm:left-auto z-50 max-w-sm">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold backdrop-blur-md ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500 shadow-rose-600/25'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-800 dark:border-slate-200 shadow-black/25'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
