import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Loader2,
  Home,
  Receipt,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { formatInr, getCycleMeta } from '../utils/subscriptionPlans';

export default function PayUStatusPage() {
  const [searchParams] = useSearchParams();
  const txnid = searchParams.get('txnid') || '';
  const queryStatus = searchParams.get('status') || '';
  const queryMessage = searchParams.get('message') || '';

  const [loading, setLoading] = useState(Boolean(txnid));
  const [refreshing, setRefreshing] = useState(false);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');
  const [copiedTxn, setCopiedTxn] = useState(false);

  const fetchStatus = useCallback(async (isRefresh = false) => {
    if (!txnid) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    try {
      const res = await api.get(`/payments/payu/status/${encodeURIComponent(txnid)}`);
      if (res?.data?.data) {
        setDetails(res.data.data);
        setError('');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load transaction status.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [txnid]);

  useEffect(() => {
    fetchStatus(false);
  }, [fetchStatus]);

  const effectiveStatus = details?.status || (queryStatus === 'success' ? 'completed' : 'failed');
  const isSuccess = effectiveStatus === 'completed';
  const isPending = effectiveStatus === 'pending';
  const rawReason = String(details?.failure_reason || queryMessage || error || '').trim();
  const isCancelled = !isSuccess && !isPending && rawReason.toLowerCase().includes('cancel');
  const cycleMeta = details?.billing_cycle ? getCycleMeta(details.billing_cycle) : null;

  const formattedReason = rawReason
    ? rawReason.charAt(0).toUpperCase() + rawReason.slice(1)
    : '';

  const handleCopyTxn = () => {
    if (!details?.txnid) return;
    navigator.clipboard?.writeText(details.txnid);
    setCopiedTxn(true);
    setTimeout(() => setCopiedTxn(false), 1800);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100 dark:from-[#09090B] dark:via-[#09090B] dark:to-[#111114] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-2xl shadow-slate-200/70 dark:shadow-black/50 overflow-hidden">
        {/* Status Accent Top Strip */}
        <div
          className={`h-1.5 w-full ${
            isSuccess
              ? 'bg-emerald-500'
              : isPending
                ? 'bg-amber-500'
                : 'bg-rose-500'
          }`}
        />

        <div className="p-6 sm:p-8 space-y-6">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-zinc-400">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm font-bold">Verifying PayU payment status...</p>
              <p className="text-xs text-slate-400">Please do not close or refresh this window.</p>
            </div>
          ) : (
            <>
              {/* Icon & Heading */}
              <div className="text-center space-y-3">
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto border shadow-sm ${
                    isSuccess
                      ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                      : isPending
                        ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                        : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
                  }`}
                >
                  {isSuccess ? (
                    <CheckCircle2 className="w-8 h-8" />
                  ) : isPending ? (
                    <Clock className="w-8 h-8" />
                  ) : (
                    <XCircle className="w-8 h-8" />
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                    <ShieldCheck className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Secured by PayU India</span>
                  </span>
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {isSuccess
                      ? 'Payment Successful!'
                      : isPending
                        ? 'Payment Pending'
                        : isCancelled
                          ? 'Payment Cancelled'
                          : 'Payment Not Completed'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
                    {isSuccess
                      ? `Your ${details?.plan_name || 'ShopsFlow'} subscription (${cycleMeta?.label || 'Active'}) is now live and ready.`
                      : isPending
                        ? 'We are waiting for confirmation from your bank or UPI app. This usually takes a few seconds.'
                        : formattedReason
                          ? `${formattedReason}.`
                          : 'The transaction could not be completed. Please try again.'}
                  </p>
                </div>
              </div>

              {/* Helpful Reassurance Banner for Failed/Cancelled */}
              {!isSuccess && !isPending && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span className="leading-relaxed">
                    {isCancelled
                      ? 'No amount was charged. Your transaction was cancelled before completion.'
                      : 'If any amount was deducted from your account, it will be automatically refunded within 5–7 business days.'}
                  </span>
                </div>
              )}

              {/* Transaction Summary Card */}
              {details && (
                <div className="rounded-2xl bg-slate-50/80 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 divide-y divide-slate-200/70 dark:divide-zinc-800 text-xs">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="flex items-center gap-1.5 font-extrabold text-slate-600 dark:text-zinc-300 uppercase tracking-wider text-[10px]">
                      <Receipt className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Transaction Summary</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        isSuccess
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : isPending
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                      }`}
                    >
                      {isSuccess ? 'Paid' : isPending ? 'Pending' : isCancelled ? 'Cancelled' : 'Failed'}
                    </span>
                  </div>

                  <div className="p-4 space-y-2.5">
                    {details.shop_name && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400">Store</span>
                        <strong className="text-slate-900 dark:text-white text-right">{details.shop_name}</strong>
                      </div>
                    )}
                    {details.plan_name && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400">Plan & Cycle</span>
                        <strong className="text-slate-900 dark:text-white text-right">
                          {details.plan_name} · {cycleMeta?.label || details.billing_cycle}
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-zinc-400">Amount</span>
                      <strong className="text-slate-900 dark:text-white font-bold">
                        {formatInr(details.amount)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-zinc-400">Reference ID</span>
                      <button
                        type="button"
                        onClick={handleCopyTxn}
                        title="Copy Transaction ID"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        <span>{details.txnid}</span>
                        {copiedTxn ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400" />
                        )}
                      </button>
                    </div>
                    {details.gateway_payment_id && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400">PayU Payment ID</span>
                        <span
                          className={`font-mono font-semibold ${
                            isSuccess
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          {details.gateway_payment_id}
                        </span>
                      </div>
                    )}
                    {details.bank_ref_num && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400">Bank Reference</span>
                        <span className="font-mono text-slate-700 dark:text-zinc-300">
                          {details.bank_ref_num}
                        </span>
                      </div>
                    )}
                    {details.subscription_ends_at && isSuccess && (
                      <div className="flex justify-between gap-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
                        <span className="text-slate-500 dark:text-zinc-400">Valid Until</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {new Date(details.subscription_ends_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Status-Specific Actions */}
              {isSuccess ? (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    to="/admin"
                    className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
                  >
                    <span>Go to Store Admin</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/"
                    className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Home className="w-4 h-4" />
                    <span>Home</span>
                  </Link>
                </div>
              ) : isPending ? (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => fetchStatus(true)}
                    disabled={refreshing}
                    className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshing ? 'Checking...' : 'Check Status Again'}</span>
                  </button>
                  <Link
                    to="/"
                    className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Home className="w-4 h-4" />
                    <span>Home</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <Link
                      to="/"
                      className="flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-slate-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all"
                    >
                      <Home className="w-4 h-4" />
                      <span>Back to Home</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => fetchStatus(true)}
                      disabled={refreshing}
                      className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                      <span>Recheck</span>
                    </button>
                  </div>
                  <p className="text-center text-[11px] text-slate-500 dark:text-zinc-400">
                    Need to complete payment later?{' '}
                    <Link
                      to="/login"
                      className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Sign in
                    </Link>{' '}
                    and go to Settings &rarr; Plan &amp; Billing.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
