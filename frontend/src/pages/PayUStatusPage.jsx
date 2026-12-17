import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import api from '../services/api';
import { formatInr, getCycleMeta } from '../utils/subscriptionPlans';

export default function PayUStatusPage() {
  const [searchParams] = useSearchParams();
  const txnid = searchParams.get('txnid') || '';
  const queryStatus = searchParams.get('status') || '';
  const queryMessage = searchParams.get('message') || '';

  const [loading, setLoading] = useState(Boolean(txnid));
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!txnid) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/payments/payu/status/${encodeURIComponent(txnid)}`);
        if (!cancelled && res?.data?.data) {
          setDetails(res.data.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || 'Unable to load transaction status.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [txnid]);

  const effectiveStatus = details?.status || (queryStatus === 'success' ? 'completed' : 'failed');
  const isSuccess = effectiveStatus === 'completed';
  const isPending = effectiveStatus === 'pending';
  const cycleMeta = details?.billing_cycle ? getCycleMeta(details.billing_cycle) : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09090B] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl p-6 sm:p-8 space-y-6">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-zinc-400">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-sm font-bold">Verifying PayU payment status...</p>
          </div>
        ) : (
          <>
            <div className="text-center space-y-3">
              <div
                className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto border ${isSuccess
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : isPending
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                  }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="w-9 h-9" />
                ) : isPending ? (
                  <Clock className="w-9 h-9" />
                ) : (
                  <XCircle className="w-9 h-9" />
                )}
              </div>

              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-zinc-300 mb-2">
                  <ShieldCheck className="w-3 h-3 text-blue-600" />
                  <span>PayU Payment Gateway</span>
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {isSuccess
                    ? 'Payment Confirmed & Plan Active!'
                    : isPending
                      ? 'Payment Pending Confirmation'
                      : 'Payment Was Not Completed'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  {isSuccess
                    ? `Your ${details?.plan_name || 'ShopsFlow'} subscription (${cycleMeta?.label || 'Active'}) is now active.`
                    : details?.failure_reason || queryMessage || error || 'You can retry payment anytime from Store Settings -> Plan & Checkout.'}
                </p>
              </div>
            </div>

            {details && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-black text-slate-700 dark:text-zinc-200 uppercase tracking-wider text-[10px] pb-1 border-b border-slate-200 dark:border-zinc-800">
                  <Receipt className="w-3.5 h-3.5 text-blue-500" />
                  <span>Transaction Summary</span>
                </div>
                {details.shop_name && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400">Store:</span>
                    <strong className="text-slate-900 dark:text-white">{details.shop_name}</strong>
                  </div>
                )}
                {details.plan_name && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400">Plan & Cycle:</span>
                    <strong className="text-slate-900 dark:text-white">
                      {details.plan_name} · {cycleMeta?.label || details.billing_cycle}
                    </strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Amount:</span>
                  <strong className="text-slate-900 dark:text-white">{formatInr(details.amount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Merchant Txn ID:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-zinc-200">{details.txnid}</span>
                </div>
                {details.gateway_payment_id && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400">PayU Payment ID:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {details.gateway_payment_id}
                    </span>
                  </div>
                )}
                {details.bank_ref_num && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-zinc-400">Bank Reference:</span>
                    <span className="font-mono text-slate-700 dark:text-zinc-300">{details.bank_ref_num}</span>
                  </div>
                )}
                {details.subscription_ends_at && isSuccess && (
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-zinc-800">
                    <span className="text-slate-500 dark:text-zinc-400">Plan Valid Until:</span>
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
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                to="/admin"
                className="flex-1 py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all"
              >
                <span>Go to Store Admin</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/"
                className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
