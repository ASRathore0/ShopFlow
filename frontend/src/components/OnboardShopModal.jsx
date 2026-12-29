import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Store, Sparkles, Check, ArrowRight, ArrowLeft, Shield, Users,
  MapPin, Phone, Mail, Lock, QrCode, ExternalLink, Loader2, X,
  ShoppingBag, Laptop, Shirt, Compass, CheckCircle2, AlertCircle, Copy,
  Eye, EyeOff, Armchair, Package, CreditCard, Calendar, ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { superAdminService } from '../services/superAdminService';
import { adminService } from '../services/adminService';
import { submitPayUForm } from '../utils/payuCheckout';
import {
  DEFAULT_PLANS,
  BILLING_CYCLES,
  TRIAL_DAYS,
  getPlanCyclePrice,
  getCycleMeta,
  formatInr,
} from '../utils/subscriptionPlans';

const createInitialForm = (plan = 'growth', cycle = '3_months') => ({
  shop_name: '',
  shop_type: 'electronics',
  owner_name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
  plan_slug: plan,
  billing_cycle: BILLING_CYCLES.some((c) => c.id === cycle) ? cycle : '3_months',
  checkout_mode: 'trial', // 'trial' (35 days free) | 'pay_now' (3/6/12 months)
  payment_method: 'upi',
  transaction_reference: '',
});

export default function OnboardShopModal({ isOpen, onClose, initialPlan = 'growth', initialCycle = '3_months' }) {
  const { user, registerShop, login, switchShop } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Store info, 2: Owner account, 3: Plan & checkout, 4: Success
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [payuConfig, setPayuConfig] = useState({ is_configured: false, mode: 'test' });
  const [adminGatewayMode, setAdminGatewayMode] = useState('payu'); // 'payu' | 'manual'

  const [form, setForm] = useState(() => createInitialForm(initialPlan, initialCycle));

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError('');
      setCreatedResult(null);
      setCopied(false);
      setShowPassword(false);
      setForm(createInitialForm(initialPlan, initialCycle));
      adminService.getPayUConfig()
        .then((res) => {
          if (res?.data) {
            setPayuConfig(res.data);
            setAdminGatewayMode(res.data.is_configured ? 'payu' : 'manual');
          }
        })
        .catch(() => { });
    }
  }, [isOpen, initialPlan, initialCycle]);

  if (!isOpen) return null;

  const verticalOptions = [
    { id: 'electronics', name: 'Electronics & Gadgets', icon: Laptop, desc: 'Laptops, phones & audio' },
    { id: 'clothing', name: 'Clothing & Fashion', icon: Shirt, desc: 'Apparel, sizes & racks' },
    { id: 'footwear', name: 'Footwear & Sneakers', icon: Compass, desc: 'Shoe display walls & boxes' },
    { id: 'furniture', name: 'Furniture & Home Decor', icon: Armchair, desc: 'Almirahs, beds, sofas & tables' },
    { id: 'groceries', name: 'Groceries & Supermarket', icon: Package, desc: 'Fresh & packaged aisles' },
    { id: 'general', name: 'Retail / General Store', icon: ShoppingBag, desc: 'Mixed showroom catalog' },
  ];

  const planOptions = DEFAULT_PLANS.map((p) => ({
    ...p,
    id: p.slug,
  }));
  const selectedPlanObj = planOptions.find((p) => p.id === form.plan_slug) || planOptions[1];
  const selectedCycleMeta = getCycleMeta(form.billing_cycle);
  const checkoutTotal = getPlanCyclePrice(selectedPlanObj, form.billing_cycle);

  const previewSlug = form.shop_name
    ? form.shop_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    : 'your-store';

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setForm((prev) => ({ ...prev, password: pwd }));
    setShowPassword(true);
  };

  const handleSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    setError('');
    setLoading(true);

    const usePayU = form.checkout_mode === 'pay_now' && (user?.role !== 'super_admin' || adminGatewayMode === 'payu');
    if (usePayU && !payuConfig.is_configured) {
      setError('PayU payment gateway is not configured yet. Please select the 35-Day Free Trial to launch right away.');
      setLoading(false);
      return;
    }

    const payload = {
      shop_name: form.shop_name.trim(),
      shop_type: form.shop_type,
      owner_name: form.owner_name.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone?.trim() || undefined,
      address: form.address?.trim() || undefined,
      plan_slug: form.plan_slug || 'growth',
      checkout_mode: form.checkout_mode || 'trial',
      billing_cycle: form.billing_cycle || '3_months',
      payment_method: form.checkout_mode === 'pay_now' ? form.payment_method : undefined,
      payment_gateway: usePayU ? 'payu' : 'manual',
      frontend_origin: usePayU ? window.location.origin : undefined,
      transaction_reference: (!usePayU && form.checkout_mode === 'pay_now')
        ? (form.transaction_reference?.trim() || undefined)
        : undefined,
    };

    let redirectingToPayU = false;
    try {
      if (user?.role === 'super_admin') {
        const res = await superAdminService.createShop(payload);
        if (res && (res.status === 'success' || res.shop)) {
          if (res.payu_checkout?.payment_url && res.payu_checkout?.params) {
            redirectingToPayU = true;
            submitPayUForm(res.payu_checkout);
            return;
          }
          setCreatedResult({
            success: true,
            shop: res.shop || res.data,
            owner: res.owner,
            subscription: res.subscription || res.shop?.subscription,
            payment: res.payment || null,
            initial_password: res.initial_password || form.password,
          });
          setStep(4);
        } else {
          setError(res?.message || 'Store creation failed. Please review your details.');
        }
      } else {
        const res = await registerShop(payload);
        if (res.success) {
          if (res.payu_checkout?.payment_url && res.payu_checkout?.params) {
            redirectingToPayU = true;
            submitPayUForm(res.payu_checkout);
            return;
          }
          setCreatedResult(res);
          setStep(4); // Success screen
        } else {
          setError(res.message || 'Onboarding failed. Please review your details.');
        }
      }
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      const firstValidationMsg = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      setError(firstValidationMsg || err.response?.data?.message || 'Onboarding failed. Please try again.');
    } finally {
      if (!redirectingToPayU) {
        setLoading(false);
      }
    }
  };

  const handleLoginAsNewOwner = async () => {
    if (user?.role === 'super_admin' && createdResult?.shop?.id) {
      setLoading(true);
      const res = await switchShop(createdResult.shop.id);
      setLoading(false);
      if (res.success) {
        onClose();
        navigate('/admin');
      } else {
        setError(res.message || 'Failed to switch into newly created store.');
      }
      return;
    }
    if (user?.role === 'shop_owner') {
      onClose();
      navigate('/admin');
      return;
    }
    const ownerEmail = createdResult?.owner?.email || createdResult?.user?.email || form.email;
    const ownerPass = createdResult?.initial_password || form.password;
    setLoading(true);
    const res = await login(ownerEmail, ownerPass);
    setLoading(false);
    if (res.success) {
      onClose();
      navigate('/admin');
    } else {
      setError(res.message || 'Failed to authenticate as new shop owner.');
    }
  };

  const handleCopyCredentials = () => {
    const ownerEmail = createdResult?.owner?.email || createdResult?.user?.email || form.email;
    const ownerPass = createdResult?.initial_password || form.password;
    const text = `ShopsFlow Retail OS Login Credentials\nStore: ${createdResult?.shop?.name}\nEmail: ${ownerEmail}\nPassword: ${ownerPass}\nLogin Portal: ${window.location.origin}/login`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 dark:bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-[#151518] border border-slate-200 dark:border-zinc-800 w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/25">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                {step === 4 ? 'Store Activated!' : 'Onboard Your Retail Store'}
              </h3>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">
                {step === 4
                  ? 'Your store is live with starter layout & catalog'
                  : `Step ${step} of 3 • ${TRIAL_DAYS}-day free full-feature trial`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Pills (Steps 1-3) */}
        {step < 4 && (
          <div className="px-5 sm:px-7 pt-4 pb-1 grid grid-cols-3 gap-2 shrink-0">
            <div className={`h-1.5 rounded-full transition-colors ${step >= 1 ? 'bg-blue-600' : 'bg-slate-200 dark:bg-zinc-800'}`} />
            <div className={`h-1.5 rounded-full transition-colors ${step >= 2 ? 'bg-blue-600' : 'bg-slate-200 dark:bg-zinc-800'}`} />
            <div className={`h-1.5 rounded-full transition-colors ${step >= 3 ? 'bg-blue-600' : 'bg-slate-200 dark:bg-zinc-800'}`} />
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="mx-5 sm:mx-7 mt-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Body content */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-4 flex-1">
          {/* STEP 1: STORE PROFILE */}
          {step === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Store Details
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Enter your physical store's name and retail specialty.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Shop Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Electronics & Gadgets"
                  value={form.shop_name}
                  onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono mt-1 block">
                  Generated Store URL: ShopsFlow.io/shop/{previewSlug}
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                  Retail Vertical (Tailors Starter Layout & Catalog)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {verticalOptions.map((v) => {
                    const Icon = v.icon;
                    const isSelected = form.shop_type === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setForm({ ...form, shop_type: v.id })}
                        className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all ${isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20'
                            : 'bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                          }`}
                      >
                        <div className={`p-1.5 rounded-xl shrink-0 ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className={`text-xs font-bold ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>
                            {v.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            {v.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Store Phone (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="+1 (555) 234-5678"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Physical Store Address
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 450 Market St, Floor 1"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: OWNER ACCOUNT */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Shop Owner Credentials
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  You'll use these credentials to access the Shop Owner Admin panel.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Morgan"
                  value={form.owner_name}
                  onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Business Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="alex@yourstore.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Admin Password * (Min. 6 chars)
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Password</span>
                  </button>
                </div>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 pr-10 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-900/60 text-xs text-blue-700 dark:text-blue-300 flex items-start gap-2">
                <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Automatic store initialization: When you complete onboarding, your store will be preloaded with starter categories, micro-locations, and a floor staff associate for testing.
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: PLAN SELECTION, 3/6/12M CYCLE & TRIAL OR CHECKOUT */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Choose Plan &amp; Billing Duration
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    Includes a {TRIAL_DAYS}-day free trial, or pay upfront for 3, 6, or 12 months.
                  </p>
                </div>
              </div>

              {/* Mandatory 3 Months / 6 Months / 1 Year Cycle Picker */}
              <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 grid grid-cols-3 gap-1.5">
                {BILLING_CYCLES.map((cycle) => {
                  const active = form.billing_cycle === cycle.id;
                  return (
                    <button
                      key={cycle.id}
                      type="button"
                      onClick={() => setForm({ ...form, billing_cycle: cycle.id })}
                      className={`py-2 px-2 rounded-xl text-center transition-all cursor-pointer ${active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800'
                        }`}
                    >
                      <div className="text-xs font-extrabold">{cycle.label}</div>
                      <div className={`text-[9px] font-semibold ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                        {cycle.saveNote}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Plans List */}
              <div className="space-y-2">
                {planOptions.map((p) => {
                  const isSelected = form.plan_slug === p.id;
                  const cyclePrice = getPlanCyclePrice(p, form.billing_cycle);
                  const effMonthly = Math.round(cyclePrice / selectedCycleMeta.months);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setForm({ ...form, plan_slug: p.id })}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20'
                          : 'bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">
                            {p.name}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            ({formatInr(p.monthlyPrice)}/mo base)
                          </span>
                          {p.badge && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                              {p.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                          {p.features.slice(0, 3).join(' • ')}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          {formatInr(cyclePrice)}
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                          {selectedCycleMeta.shortLabel} ({formatInr(effMonthly)}/mo)
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Activation Mode: 35-Day Free Trial vs Pay Now Checkout */}
              <div className="space-y-2">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400 block">
                  Payment Option
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, checkout_mode: 'trial' })}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${form.checkout_mode === 'trial'
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/25'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {TRIAL_DAYS}-Day Free Trial
                      </span>
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">₹0 Today</span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1">
                      Full access for {TRIAL_DAYS} days. Upgrade to 3M / 6M / 1Y anytime later.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, checkout_mode: 'pay_now' })}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${form.checkout_mode === 'pay_now'
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/25'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        Pay &amp; Activate Now
                      </span>
                      <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                        {formatInr(checkoutTotal)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1">
                      Pay for {selectedCycleMeta.label} upfront ({selectedPlanObj.name}).
                    </p>
                  </button>
                </div>
              </div>

              {/* Clean Checkout Section when paying upfront */}
              {form.checkout_mode === 'pay_now' && (
                <div className="rounded-2xl bg-slate-50/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                          {user?.role === 'super_admin' && adminGatewayMode === 'manual'
                            ? 'Manual Payment Recording'
                            : 'Secure PayU India Checkout'}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                          {selectedPlanObj.name} Plan &middot; {selectedCycleMeta.label}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">Total Due</div>
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        {formatInr(checkoutTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Super Admin segmented toggle only */}
                  {user?.role === 'super_admin' && (
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-zinc-800">
                      <button
                        type="button"
                        onClick={() => setAdminGatewayMode('payu')}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${adminGatewayMode === 'payu'
                            ? 'bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                          }`}
                      >
                        PayU Online Checkout
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminGatewayMode('manual')}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${adminGatewayMode === 'manual'
                            ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                          }`}
                      >
                        Mark Paid (Manual)
                      </button>
                    </div>
                  )}

                  {user?.role === 'super_admin' && adminGatewayMode === 'manual' ? (
                    <input
                      type="text"
                      placeholder="Optional UTR / Payment Reference ID (auto-generated if blank)"
                      value={form.transaction_reference}
                      onChange={(e) => setForm({ ...form, transaction_reference: e.target.value })}
                      className="w-full bg-white dark:bg-zinc-950 text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {['UPI / QR', 'Credit / Debit Card', 'NetBanking', 'Wallets'].map((label) => (
                          <span
                            key={label}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-[10px] font-bold text-slate-600 dark:text-zinc-300"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed flex items-start gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          {payuConfig.is_configured
                            ? `You will be redirected to PayU India (${payuConfig.mode === 'live' ? 'Live' : 'Test'}) to complete payment. Your store is created and activated only after payment succeeds.`
                            : 'PayU credentials not configured yet — choose 35-Day Free Trial or configure PayU in Super Admin.'}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Summary box */}
              <div className="p-3.5 bg-slate-50 dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>Store Name:</span>
                  <strong className="text-slate-900 dark:text-white">{form.shop_name}</strong>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>Plan &amp; Billing:</span>
                  <strong className="text-slate-900 dark:text-white">
                    {selectedPlanObj.name} · {form.checkout_mode === 'trial' ? `${TRIAL_DAYS}-Day Free Trial` : `${selectedCycleMeta.label} (${formatInr(checkoutTotal)})`}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>Store Admin:</span>
                  <strong className="text-slate-900 dark:text-white">{form.email}</strong>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: ONBOARDING SUCCESS SCREEN */}
          {step === 4 && createdResult && (
            <div className="text-center space-y-4 py-2 animate-fade-in">
              <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Welcome to ShopsFlow, {createdResult.shop?.name}!
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
                  Your store catalog, micro-locations, entrance QR signage, and floor staff dispatcher are now fully active.
                </p>
              </div>

              {/* Ready credentials card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-left text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Storefront URL:</span>
                  <a
                    href={`/shop/${createdResult.shop?.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
                  >
                    <span>/shop/{createdResult.shop?.slug}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Admin Email:</span>
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {createdResult.owner?.email || createdResult.user?.email || form.email}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Admin Password:</span>
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    {createdResult.initial_password || form.password}
                  </strong>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400">Assigned Role:</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                    Shop Owner Admin
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400">Subscription Plan:</span>
                  {createdResult.subscription?.status === 'active' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                      Active • {getCycleMeta(createdResult.subscription?.billing_cycle).label} Paid ({formatInr(createdResult.payment?.amount || createdResult.subscription?.amount_paid)})
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      {TRIAL_DAYS}-Day Free Trial Active
                    </span>
                  )}
                </div>
                {createdResult.payment?.transaction_reference && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-zinc-400">Payment Reference:</span>
                    <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                      {createdResult.payment.transaction_reference}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="w-full mt-2 py-2 px-3 rounded-xl bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Credentials Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Copy Owner Credentials</span>
                    </>
                  )}
                </button>
              </div>

              {/* Direct action buttons */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={handleLoginAsNewOwner}
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-blue-600/25 flex items-center justify-center gap-2 transition-all"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Store className="w-4 h-4" />
                      <span>{user?.role === 'super_admin' ? 'Open Store Admin Panel' : 'Log In As This Shop Owner'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`/shop/${createdResult.shop?.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-blue-500" />
                    <span>Customer QR</span>
                  </a>

                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Done</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation (Steps 1-3) */}
        {step < 4 && (
          <div className="px-5 sm:px-7 py-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/50 dark:bg-zinc-900/40 shrink-0">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                disabled={loading}
                className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white text-xs font-bold"
              >
                Cancel
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !form.shop_name.trim()) {
                    setError('Please enter your shop name.');
                    return;
                  }
                  if (step === 2 && (!form.owner_name.trim() || !form.email.trim() || form.password.length < 6)) {
                    setError('Please fill all owner account fields with valid credentials (password min 6 chars).');
                    return;
                  }
                  setError('');
                  setStep(step + 1);
                }}
                className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="py-2.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/25 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {form.checkout_mode === 'pay_now' && (user?.role !== 'super_admin' || adminGatewayMode === 'payu')
                        ? 'Redirecting to PayU...'
                        : 'Setting Up Store...'}
                    </span>
                  </>
                ) : (
                  <>
                    {form.checkout_mode === 'pay_now' && (user?.role !== 'super_admin' || adminGatewayMode === 'payu') ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {form.checkout_mode === 'pay_now'
                        ? (user?.role === 'super_admin' && adminGatewayMode === 'manual'
                            ? `Mark Paid (${formatInr(checkoutTotal)}) & Launch`
                            : `Proceed to Pay ${formatInr(checkoutTotal)}`)
                        : `Start ${TRIAL_DAYS}-Day Free Trial`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
