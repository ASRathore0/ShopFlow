import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles, ShieldCheck, Check, CreditCard, Smartphone, Landmark,
  Clock, Calendar, Receipt, Loader2, RefreshCw, ArrowUpRight, CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { submitPayUForm } from '../utils/payuCheckout';
import {
  TRIAL_DAYS,
  BILLING_CYCLES,
  DEFAULT_PLANS,
  getPlanCyclePrice,
  getCycleMeta,
  formatInr,
} from '../utils/subscriptionPlans';

export default function SubscriptionBillingTab({ showToast, onSubscriptionUpdated }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);

  const [subInfo, setSubInfo] = useState(null);
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [payments, setPayments] = useState([]);

  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedCycle, setSelectedCycle] = useState('6_months');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [verifyingTxn, setVerifyingTxn] = useState('');

  const onSubUpdatedRef = useRef(onSubscriptionUpdated);
  const showToastRef = useRef(showToast);
  useEffect(() => {
    onSubUpdatedRef.current = onSubscriptionUpdated;
  }, [onSubscriptionUpdated]);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  const fetchSubscription = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getSubscription();
      const data = res?.data;
      if (data) {
        setSubInfo(data);
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
          const currentPlan = data.subscription?.plan_id;
          const defaultPlan =
            data.plans.find((p) => p.id === currentPlan) ||
            data.plans.find((p) => p.slug === 'growth') ||
            data.plans[0];
          setSelectedPlanId((prev) => prev || defaultPlan?.id || null);
        }
        if (data.subscription?.billing_cycle && BILLING_CYCLES.some((c) => c.id === data.subscription.billing_cycle)) {
          setSelectedCycle(data.subscription.billing_cycle);
        }
        setPayments(Array.isArray(data.payments) ? data.payments : []);
        onSubUpdatedRef.current?.(data);
      }
    } catch (err) {
      showToastRef.current?.(err?.response?.data?.message || 'Failed to load subscription billing details.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const activeSub = subInfo?.subscription;
  const isTrial = Boolean(subInfo?.is_trial);
  const isExpired = Boolean(subInfo?.is_expired);
  const daysRemaining = Number(subInfo?.days_remaining ?? 0);
  const payuConfig = subInfo?.payu || { is_configured: false, mode: 'test' };

  const selectedPlan =
    plans.find((p) => p.id === selectedPlanId || p.slug === selectedPlanId) ||
    plans[0];

  const cycleMeta = getCycleMeta(selectedCycle);
  const checkoutAmount = getPlanCyclePrice(selectedPlan, selectedCycle);
  const effectiveMonthly = Math.round(checkoutAmount / cycleMeta.months);

  const handleCheckout = async () => {
    if (!selectedPlan?.id) {
      showToast?.('Please wait for plans to load from server or refresh.', 'error');
      return;
    }
    if (!payuConfig.is_configured) {
      showToast?.(
        'PayU Merchant Key & Salt are not configured yet. Ask your Super Admin to configure PayU Gateway.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminService.initiatePayUCheckout({
        plan_id: selectedPlan.id,
        billing_cycle: selectedCycle,
        payment_method: paymentMethod,
      });
      if (res?.data?.payment_url && res?.data?.params) {
        showToast?.('Redirecting to PayU secure checkout...', 'success');
        submitPayUForm(res.data);
      } else {
        showToast?.('Invalid PayU session returned by server.', 'error');
        setSubmitting(false);
      }
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Unable to start PayU checkout.', 'error');
      setSubmitting(false);
    }
  };

  const handleVerifyPending = async (txnid) => {
    if (!txnid) return;
    setVerifyingTxn(txnid);
    try {
      const res = await adminService.verifyPayUTransaction(txnid);
      showToast?.(res?.message || 'PayU payment verified!', 'success');
      await fetchSubscription();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Transaction not completed on PayU yet.', 'error');
      await fetchSubscription();
    } finally {
      setVerifyingTxn('');
    }
  };

  const handleStartTrial = async () => {
    if (!selectedPlan?.id) return;
    setStartingTrial(true);
    try {
      const res = await adminService.startFreeTrial({ plan_id: selectedPlan.id });
      showToast?.(res?.message || `${TRIAL_DAYS}-day free trial activated!`, 'success');
      await fetchSubscription();
    } catch (err) {
      showToast?.(err?.response?.data?.message || 'Unable to start free trial.', 'error');
    } finally {
      setStartingTrial(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-center gap-3 text-sm font-bold text-slate-500 dark:text-zinc-400">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Loading subscription plans & payment history...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* CURRENT SUBSCRIPTION & 35-DAY TRIAL STATUS BANNER */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-[11px] font-black uppercase tracking-wider text-blue-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{activeSub?.plan?.name || 'Starter'} Plan</span>
              </span>

              {isExpired ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/20 border border-red-400/30 text-[11px] font-bold text-red-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Expired — Renew with 3M / 6M / 1Y Checkout</span>
                </span>
              ) : isTrial ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-[11px] font-bold text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{subInfo?.trial_days || TRIAL_DAYS}-Day Free Trial • {daysRemaining} days left</span>
                </span>
              ) : activeSub ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Active ({getCycleMeta(activeSub.billing_cycle).label}) • {daysRemaining} days left</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-700 text-[11px] font-bold text-slate-300">
                  <span>No Active Subscription</span>
                </span>
              )}
            </div>

            <h3 className="text-xl font-black tracking-tight">
              Store Subscription & Billing Checkout
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Every plan includes a full-feature <strong>{TRIAL_DAYS}-day free trial</strong>. Paid checkout is supported strictly on <strong>3 Months</strong>, <strong>6 Months</strong>, or <strong>1 Year</strong> commitments (single-month checkout is not enabled).
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-md text-left min-w-[160px]">
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-300">
                {isTrial ? 'Trial Ends' : 'Valid Until'}
              </div>
              <div className="text-sm font-black text-white mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-400" />
                <span>
                  {activeSub?.ends_at || activeSub?.trial_ends_at
                    ? new Date(activeSub.ends_at || activeSub.trial_ends_at).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                    : 'Not Started'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchSubscription}
              className="px-3.5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Refresh subscription status"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* PLAN SELECTOR + STRICT 3M / 6M / 1Y CYCLE CHECKOUT */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 columns: Plan + Cycle Selection */}
        <div className="xl:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-6">
          {/* Step 1: Cycle Bar (3 Months / 6 Months / 1 Year ONLY) */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  1. Select Checkout Commitment Cycle
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Checkout payments are accepted only for 3 Months, 6 Months, or 1 Year plans.
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 self-start">
                35-Day Free Trial Included
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BILLING_CYCLES.map((cycle) => {
                const isSelected = selectedCycle === cycle.id;
                const priceForCycle = getPlanCyclePrice(selectedPlan, cycle.id);
                return (
                  <button
                    key={cycle.id}
                    type="button"
                    onClick={() => setSelectedCycle(cycle.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-md shadow-blue-600/10'
                        : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-slate-900 dark:text-white">
                        {cycle.label}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                          }`}
                      >
                        {cycle.badge}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-slate-900 dark:text-white">
                        {formatInr(priceForCycle)}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        ({formatInr(Math.round(priceForCycle / cycle.months))}/mo eq.)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Plan Tiers */}
          <div className="space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              2. Choose Your ShopsFlow Plan
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id || selectedPlan?.slug === plan.slug;
                const isCurrent = activeSub?.plan_id === plan.id;
                const cyclePrice = getPlanCyclePrice(plan, selectedCycle);
                const monthlyBase = Number(plan.price || plan.monthlyPrice || Math.round(cyclePrice / cycleMeta.months));
                const features = Array.isArray(plan.features) ? plan.features : [];

                return (
                  <button
                    key={plan.id || plan.slug}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id || plan.slug)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between cursor-pointer ${isSelected
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-md shadow-blue-600/10'
                        : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black text-slate-900 dark:text-white">
                              {plan.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                            Up to {plan.max_employees} staff • {plan.max_products?.toLocaleString?.() || plan.max_products} products
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-lg font-black text-slate-900 dark:text-white">
                            {formatInr(cyclePrice)}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            {cycleMeta.label} • Base {formatInr(monthlyBase)}/mo
                          </div>
                        </div>
                      </div>

                      {features.length > 0 && (
                        <ul className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-1.5">
                          {features.slice(0, 4).map((feat, idx) => (
                            <li key={idx} className="text-[11px] text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column: Checkout Box */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                3. Order Checkout
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                {cycleMeta.label} Only
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Selected Plan</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedPlan?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Billing Cycle</span>
                <span className="font-bold text-slate-900 dark:text-white">{cycleMeta.label} ({cycleMeta.months} months)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Effective Rate</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatInr(effectiveMonthly)}/mo</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-zinc-800 text-sm">
                <span className="font-black text-slate-900 dark:text-white">Total Payable</span>
                <span className="font-black text-blue-600 dark:text-blue-400">{formatInr(checkoutAmount)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'upi', label: 'UPI / QR', Icon: Smartphone },
                  { id: 'card', label: 'Card', Icon: CreditCard },
                  { id: 'netbanking', label: 'NetBank', Icon: Landmark },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`py-2.5 px-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${paymentMethod === id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* PayU Gateway Status Notice */}
            <div
              className={`p-3 rounded-2xl border text-[11px] flex items-start gap-2 ${payuConfig.is_configured
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-300'
                }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">
                  {payuConfig.is_configured
                    ? `PayU India Hosted Checkout (${payuConfig.mode === 'live' ? 'Live' : 'Test Sandbox'} Mode)`
                    : 'PayU Gateway Needs Configuration'}
                </div>
                <div className="opacity-85 mt-0.5">
                  {payuConfig.is_configured
                    ? 'Supports UPI, Credit/Debit Cards, NetBanking & Wallets via PayU SHA-512 verified redirect.'
                    : 'Configure PayU Merchant Key & Salt in Super Admin -> PayU Gateway or server .env.'}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={submitting || !selectedPlan || !payuConfig.is_configured}
              onClick={handleCheckout}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>
                {submitting
                  ? 'Connecting to PayU...'
                  : `Pay ${formatInr(checkoutAmount)} via PayU (${cycleMeta.label})`}
              </span>
            </button>

            {!activeSub && payments.length === 0 && (
              <button
                type="button"
                disabled={startingTrial || !selectedPlan}
                onClick={handleStartTrial}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {startingTrial ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5 text-blue-500" />}
                <span>
                  Start {TRIAL_DAYS}-Day Free Trial on {selectedPlan?.name}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* PAYMENT HISTORY TABLE */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Subscription Payment Ledger
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Verified 3-month, 6-month & 1-year subscription transactions for your store
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
            {payments.length} {payments.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-dashed border-slate-200 dark:border-zinc-800 text-center text-xs text-slate-500 dark:text-zinc-400">
            No paid checkout transactions yet. Your store is currently on a 35-day free trial or awaiting your first 3M / 6M / 1Y checkout.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Plan & Cycle</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Transaction Ref</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/30">
                    <td className="py-3 pr-4 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                      {p.created_at
                        ? new Date(p.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                        : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {p.plan?.name || 'Subscription'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                        {getCycleMeta(p.billing_cycle).label} ({p.duration_months || getCycleMeta(p.billing_cycle).months} mos)
                      </div>
                    </td>
                    <td className="py-3 pr-4 uppercase font-semibold text-slate-600 dark:text-zinc-300">
                      {p.payment_method || 'UPI'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-600 dark:text-zinc-300">
                      {p.transaction_reference || '—'}
                    </td>
                    <td className="py-3 pr-4 font-black text-slate-900 dark:text-white">
                      {formatInr(p.amount)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {p.payment_gateway === 'payu' && p.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyPending(p.transaction_reference)}
                            disabled={verifyingTxn === p.transaction_reference}
                            className="px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {verifyingTxn === p.transaction_reference ? 'Checking...' : 'Verify'}
                          </button>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold capitalize ${p.status === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                              : p.status === 'pending'
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
                                : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20'
                            }`}
                        >
                          <ArrowUpRight className="w-3 h-3" />
                          <span>{p.status || 'completed'}</span>
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
