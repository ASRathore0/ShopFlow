import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Store, Sparkles, Check, ArrowRight, ArrowLeft, Shield, Users,
  MapPin, Phone, Mail, Lock, QrCode, ExternalLink, Loader2, X,
  ShoppingBag, Laptop, Shirt, Compass, CheckCircle2, AlertCircle, Copy,
  Eye, EyeOff, Armchair, Package, CreditCard, Calendar, ShieldCheck, Tag
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { superAdminService } from '../services/superAdminService';
import { adminService } from '../services/adminService';
import api from '../services/api';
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
  const [adminSkipPayment, setAdminSkipPayment] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [form, setForm] = useState(() => createInitialForm(initialPlan, initialCycle));

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError('');
      setCreatedResult(null);
      setCopied(false);
      setShowPassword(false);
      setAdminSkipPayment(false);
      setCouponInput('');
      setAppliedCoupon(null);
      setCouponError('');
      setForm(createInitialForm(initialPlan, initialCycle));
      adminService.getPayUConfig()
        .then((res) => {
          if (res?.data) {
            setPayuConfig(res.data);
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
  const rawPlanTotal = getPlanCyclePrice(selectedPlanObj, form.billing_cycle);
  const couponDiscount = (appliedCoupon && appliedCoupon.plan_slug === form.plan_slug && appliedCoupon.billing_cycle === form.billing_cycle)
    ? appliedCoupon.discount_amount
    : 0;
  const checkoutTotal = Math.max(1, rawPlanTotal - couponDiscount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    setValidatingCoupon(true);
    setCouponError('');
    try {
      const res = await api.post('/coupons/validate', {
        code,
        plan_slug: form.plan_slug,
        billing_cycle: form.billing_cycle,
      });
      if (res?.data?.data?.valid) {
        setAppliedCoupon({
          ...res.data.data,
          plan_slug: form.plan_slug,
          billing_cycle: form.billing_cycle,
        });
      }
    } catch (err) {
      setAppliedCoupon(null);
      if (!err?.response) {
        setCouponError('Unable to reach server. Make sure the backend is running.');
      } else {
        setCouponError(err.response?.data?.message || 'Invalid coupon code.');
      }
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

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

    const skipPayment = user?.role === 'super_admin' && form.checkout_mode === 'pay_now' && adminSkipPayment;
    const usePayU = form.checkout_mode === 'pay_now' && !skipPayment;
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
      payment_method: form.checkout_mode === 'pay_now' && !skipPayment ? form.payment_method : undefined,
      payment_gateway: usePayU ? 'payu' : 'manual',
      skip_payment: skipPayment || undefined,
      frontend_origin: usePayU ? window.location.origin : undefined,
      coupon_code: (usePayU && appliedCoupon && appliedCoupon.plan_slug === form.plan_slug && appliedCoupon.billing_cycle === form.billing_cycle)
        ? appliedCoupon.code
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

  const stepsMeta = [
    { id: 1, label: 'Store Details' },
    { id: 2, label: 'Owner Account' },
    { id: 3, label: 'Plan & Launch' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 dark:bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="bg-white dark:bg-[#121215] border-t sm:border border-slate-200/80 dark:border-zinc-800 w-full sm:max-w-2xl rounded-t-[28px] sm:rounded-3xl shadow-2xl shadow-slate-900/20 dark:shadow-black/60 overflow-hidden max-h-[94vh] sm:max-h-[90vh] flex flex-col">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-white dark:bg-[#121215] shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700" />
        </div>

        {/* Branded Top Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-7 py-3.5 sm:py-4 border-b border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-3 bg-white dark:bg-[#121215] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/25 shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                  {step === 4 ? 'Store Activated!' : 'Launch Your Store'}
                </h3>
                {step < 4 && (
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                    {TRIAL_DAYS}-Day Free Trial
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 truncate">
                {step === 4
                  ? 'Your store is live with starter layout & catalog'
                  : 'Set up your ShopsFlow retail portal in under 2 minutes'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Labeled Stepper (Steps 1-3) */}
        {step < 4 && (
          <div className="px-4 sm:px-7 py-3 bg-slate-50/70 dark:bg-zinc-900/50 border-b border-slate-100 dark:border-zinc-800/70 shrink-0">
            <div className="flex items-center justify-between gap-2">
              {stepsMeta.map((s, idx) => {
                const isDone = step > s.id;
                const isActive = step === s.id;
                return (
                  <React.Fragment key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (isDone) {
                          setError('');
                          setStep(s.id);
                        }
                      }}
                      className={`flex items-center gap-2 shrink-0 transition-opacity ${isDone ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center transition-all ${
                          isDone
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                            : isActive
                              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 ring-4 ring-blue-600/15'
                              : 'bg-slate-200 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.id}
                      </span>
                      <span
                        className={`text-[11px] sm:text-xs font-bold ${
                          isActive
                            ? 'text-slate-900 dark:text-white'
                            : isDone
                              ? 'text-emerald-700 dark:text-emerald-400 hidden sm:inline'
                              : 'text-slate-400 dark:text-zinc-500 hidden sm:inline'
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                    {idx < stepsMeta.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 rounded-full transition-colors ${
                          step > s.id ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-zinc-800'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="mx-4 sm:mx-7 mt-3 p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="p-4 sm:p-7 overflow-y-auto space-y-5 flex-1 overscroll-contain">
          {/* STEP 1: STORE PROFILE */}
          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Tell us about your store
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  We&apos;ll tailor your starter categories, catalog, and floor layout automatically.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                  Shop Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. VR Collection"
                    value={form.shop_name}
                    onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-medium focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-zinc-400 font-mono max-w-full truncate">
                  <QrCode className="w-3 h-3 text-blue-600 shrink-0" />
                  <span className="truncate">shopsflow.in/shop/<strong className="text-slate-800 dark:text-zinc-200">{previewSlug}</strong></span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                  Retail Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {verticalOptions.map((v) => {
                    const Icon = v.icon;
                    const isSelected = form.shop_type === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setForm({ ...form, shop_type: v.id })}
                        className={`p-3 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-600 shadow-sm shadow-blue-600/10'
                            : 'bg-white dark:bg-zinc-900/70 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`text-xs font-extrabold truncate ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>
                            {v.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                            {v.desc}
                          </div>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                    Store Phone <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-medium focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                    Store Address <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="e.g. MG Road, Floor 1"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-medium focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: OWNER ACCOUNT */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Create your owner account
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Use these credentials to sign in to your Store Admin dashboard &amp; POS billing.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Amit Singh"
                    value={form.owner_name}
                    onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-medium focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block">
                  Business Email <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="owner@yourstore.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-medium focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Admin Password <span className="text-rose-500">*</span>{' '}
                    <span className="text-[10px] font-normal text-slate-400">(Min. 6 chars)</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Auto-generate</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Create a strong password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white pl-10 pr-11 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm sm:text-xs font-mono focus:bg-white dark:focus:bg-zinc-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Included Setup Highlights */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Included automatically at launch
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-zinc-300">
                  {[
                    'Starter categories & catalog',
                    'Floor shelf & rack mapping',
                    'Digital entrance QR signage',
                    'POS & WhatsApp billing ready',
                  ].map((feat) => (
                    <div key={feat} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="font-medium">{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PLAN SELECTION, 3/6/12M CYCLE & TRIAL OR CHECKOUT */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Choose your plan &amp; activation
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Start free for {TRIAL_DAYS} days or save more by paying upfront for 3, 6, or 12 months.
                </p>
              </div>

              {/* Billing Cycle Segmented Control */}
              <div className="p-1 rounded-2xl bg-slate-100 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 grid grid-cols-3 gap-1">
                {BILLING_CYCLES.map((cycle) => {
                  const active = form.billing_cycle === cycle.id;
                  return (
                    <button
                      key={cycle.id}
                      type="button"
                      onClick={() => setForm({ ...form, billing_cycle: cycle.id })}
                      className={`py-2 px-1.5 sm:px-2 rounded-xl text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm ring-1 ring-slate-200/80 dark:ring-zinc-700'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{cycle.label}</div>
                      <div className={`text-[9px] font-bold ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-zinc-500'}`}>
                        {cycle.saveNote}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Plans List (includes Free Trial right below Business) */}
              <div className="space-y-2.5">
                {planOptions.map((p) => {
                  const isSelected = form.checkout_mode === 'pay_now' && form.plan_slug === p.id;
                  const cyclePrice = getPlanCyclePrice(p, form.billing_cycle);
                  const effMonthly = Math.round(cyclePrice / selectedCycleMeta.months);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setForm({ ...form, plan_slug: p.id, checkout_mode: 'pay_now' })}
                      className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-600 shadow-sm shadow-blue-600/10'
                          : 'bg-white dark:bg-zinc-900/70 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-blue-600 bg-blue-600' : 'border-slate-300 dark:border-zinc-600'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-black text-sm text-slate-900 dark:text-white">
                                {p.name}
                              </span>
                              {p.badge && (
                                <span className="text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider bg-blue-600 text-white">
                                  {p.badge}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                              {p.features.slice(0, 3).map((f) => (
                                <span key={f} className="inline-flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                  <span>{f}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base font-black text-slate-900 dark:text-white leading-tight">
                            {formatInr(cyclePrice)}
                          </div>
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                            {formatInr(effMonthly)}/mo
                          </div>
                          <div className="text-[9px] text-slate-400 line-through">
                            {formatInr(p.monthlyPrice)}/mo
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Divider */}
                <div className="relative py-1 flex items-center">
                  <div className="flex-1 border-t border-slate-200 dark:border-zinc-800" />
                  <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Or try risk-free
                  </span>
                  <div className="flex-1 border-t border-slate-200 dark:border-zinc-800" />
                </div>

                {/* Premium Free Trial Card (below Business) */}
                {(() => {
                  const isTrialSelected = form.checkout_mode === 'trial';
                  return (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, checkout_mode: 'trial', plan_slug: 'growth' })}
                      className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        isTrialSelected
                          ? 'bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-zinc-900 border-emerald-600 shadow-sm shadow-emerald-600/10'
                          : 'bg-white dark:bg-zinc-900/70 border-slate-200 dark:border-zinc-800 hover:border-emerald-300 dark:hover:border-emerald-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              isTrialSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 dark:border-zinc-600'
                            }`}
                          >
                            {isTrialSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-black text-sm text-slate-900 dark:text-white">
                                {TRIAL_DAYS}-Day Free Trial
                              </span>
                              <span className="text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider bg-emerald-600 text-white">
                                No Card Needed
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span>Full Growth features</span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span>Instant launch</span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span>Upgrade anytime</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base font-black text-emerald-600 dark:text-emerald-400 leading-tight">
                            ₹0
                          </div>
                          <div className="text-[10px] font-bold text-slate-500 dark:text-zinc-400">
                            for {TRIAL_DAYS} days
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })()}
              </div>

              {/* Super Admin Only: Option to Onboard Without Payment */}
              {user?.role === 'super_admin' && form.checkout_mode === 'pay_now' && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={adminSkipPayment}
                    onChange={(e) => setAdminSkipPayment(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                        Onboard without payment
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-300">
                        Super Admin
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 leading-relaxed">
                      Skip PayU checkout and activate this store immediately on the selected <strong>{selectedPlanObj.name} ({selectedCycleMeta.label})</strong> plan with no payment recorded.
                    </p>
                  </div>
                </label>
              )}

              {/* Clean Checkout Section when paying upfront */}
              {form.checkout_mode === 'pay_now' && !(user?.role === 'super_admin' && adminSkipPayment) && (
                <div className="rounded-2xl bg-slate-50/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                          Secure PayU India Checkout
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                          {selectedPlanObj.name} Plan &middot; {selectedCycleMeta.label}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">Total Due</div>
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        {formatInr(checkoutTotal)}
                      </div>
                      {couponDiscount > 0 && (
                        <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 line-through decoration-slate-400">
                          {formatInr(rawPlanTotal)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Coupon Code Redemption */}
                  <div className="space-y-2">
                    {appliedCoupon && couponDiscount > 0 ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 truncate">
                            {appliedCoupon.code}
                          </span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                            (-{formatInr(couponDiscount)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          className="text-[11px] font-bold text-rose-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={couponInput}
                            onChange={(e) => {
                              setCouponInput(e.target.value.toUpperCase());
                              if (couponError) setCouponError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleApplyCoupon();
                              }
                            }}
                            placeholder="Have a coupon code?"
                            className="w-full bg-white dark:bg-zinc-950 text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono uppercase focus:ring-2 focus:ring-violet-500 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={validatingCoupon || !couponInput.trim()}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-700 dark:hover:bg-zinc-600 disabled:opacity-50 text-white text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1.5"
                        >
                          {validatingCoupon ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          <span>Apply</span>
                        </button>
                      </div>
                    )}
                    {couponError && (
                      <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        {couponError}
                      </p>
                    )}
                  </div>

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
                        You will be redirected to PayU India{payuConfig.is_configured ? ` (${payuConfig.mode === 'live' ? 'Live' : 'Test'})` : ''} to complete payment. Your store is created and activated only after payment succeeds.
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Compact Order Summary */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-zinc-400">Store</span>
                  <strong className="text-slate-900 dark:text-white truncate">{form.shop_name}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-zinc-400">Admin Login</span>
                  <strong className="text-slate-900 dark:text-white truncate">{form.email}</strong>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400">Activation</span>
                  <strong className="text-slate-900 dark:text-white text-right">
                    {selectedPlanObj.name} &middot; {form.checkout_mode === 'trial'
                      ? `${TRIAL_DAYS}-Day Free Trial`
                      : (user?.role === 'super_admin' && adminSkipPayment
                          ? `${selectedCycleMeta.label} (No payment)`
                          : `${selectedCycleMeta.label} (${formatInr(checkoutTotal)})`)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: ONBOARDING SUCCESS SCREEN */}
          {step === 4 && createdResult && (
            <div className="text-center space-y-4 py-2 animate-fade-in">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-1">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  Welcome to ShopsFlow, {createdResult.shop?.name}!
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  Your storefront, micro-locations, entrance QR signage, and POS billing are ready to use.
                </p>
              </div>

              {/* Ready credentials card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-left text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-zinc-400">Storefront URL</span>
                  <a
                    href={`/shop/${createdResult.shop?.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 truncate"
                  >
                    <span className="truncate">/shop/{createdResult.shop?.slug}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-zinc-400">Admin Email</span>
                  <strong className="font-mono text-slate-900 dark:text-white truncate">
                    {createdResult.owner?.email || createdResult.user?.email || form.email}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-zinc-400">Admin Password</span>
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    {createdResult.initial_password || form.password}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400">Plan Status</span>
                  {createdResult.subscription?.status === 'active' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                      Active &middot; {getCycleMeta(createdResult.subscription?.billing_cycle).label} ({formatInr(createdResult.payment?.amount || createdResult.subscription?.amount_paid)})
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      {TRIAL_DAYS}-Day Free Trial
                    </span>
                  )}
                </div>
                {createdResult.payment?.transaction_reference && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-zinc-400">Payment Ref</span>
                    <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                      {createdResult.payment.transaction_reference}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="w-full mt-2 py-2.5 px-3 rounded-xl bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Credentials Copied!</span>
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
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleLoginAsNewOwner}
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-xl shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Store className="w-4 h-4" />
                      <span>{user?.role === 'super_admin' ? 'Open Store Admin Panel' : 'Go to My Dashboard'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={`/shop/${createdResult.shop?.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-blue-500" />
                    <span>View Storefront</span>
                  </a>

                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Done</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Navigation (Steps 1-3) */}
        {step < 4 && (
          <div className="px-4 sm:px-7 py-3.5 sm:py-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 bg-white dark:bg-[#121215] shrink-0">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(step - 1);
                }}
                disabled={loading}
                className="py-2.5 sm:py-3 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 sm:py-3 px-3 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white text-xs font-bold cursor-pointer"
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
                className="flex-1 sm:flex-none py-2.5 sm:py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="flex-1 sm:flex-none py-2.5 sm:py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {form.checkout_mode === 'pay_now' && !(user?.role === 'super_admin' && adminSkipPayment)
                        ? 'Redirecting to PayU...'
                        : 'Setting Up Store...'}
                    </span>
                  </>
                ) : (
                  <>
                    {form.checkout_mode === 'pay_now' && !(user?.role === 'super_admin' && adminSkipPayment) ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {form.checkout_mode === 'pay_now'
                        ? (user?.role === 'super_admin' && adminSkipPayment
                            ? 'Onboard Store (No Payment)'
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
