import React, { useEffect, useState } from 'react';
import { X, CreditCard, ShieldCheck, Check, Copy, Loader2, Eye, EyeOff, AlertCircle, Wifi } from 'lucide-react';
import { superAdminService } from '../services/superAdminService';

export default function ManagePayUGatewayModal({ isOpen, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showSalt, setShowSalt] = useState(false);

  const [configMeta, setConfigMeta] = useState({
    is_configured: false,
    has_salt: false,
    masked_salt: '',
    source: 'unconfigured',
    callback_url: '',
  });

  const [form, setForm] = useState({
    merchant_key: '',
    merchant_salt: '',
    mode: 'test',
  });

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError('');
    setTestResult(null);
    setShowSalt(false);
    superAdminService
      .getPayUGatewayConfig()
      .then((res) => {
        const d = res?.data;
        if (d) {
          setConfigMeta(d);
          setForm({
            merchant_key: d.merchant_key || '',
            merchant_salt: '',
            mode: d.mode || 'test',
          });
        }
      })
      .catch((err) => {
        setError(err?.response?.data?.message || 'Unable to load PayU configuration.');
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestCredentials = async () => {
    setError('');
    setTestResult(null);
    if (!form.merchant_key.trim()) {
      setError('Enter your PayU Merchant Key first.');
      return;
    }
    setTesting(true);
    try {
      const res = await superAdminService.testPayUGatewayConfig({
        merchant_key: form.merchant_key.trim(),
        merchant_salt: form.merchant_salt.trim() || undefined,
        mode: form.mode,
      });
      setTestResult({ ok: true, message: res?.message || 'PayU credentials verified!' });
    } catch (err) {
      const data = err?.response?.data;
      setTestResult({
        ok: false,
        suggestedMode: data?.data?.suggested_mode || null,
        message: data?.message || 'PayU rejected these credentials.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.merchant_key.trim()) {
      setError('PayU Merchant Key is required.');
      return;
    }
    if (!form.merchant_salt.trim() && !configMeta.has_salt) {
      setError('PayU Merchant Salt is required for initial setup.');
      return;
    }

    setSaving(true);
    try {
      const res = await superAdminService.updatePayUGatewayConfig({
        merchant_key: form.merchant_key.trim(),
        merchant_salt: form.merchant_salt.trim() || undefined,
        mode: form.mode,
      });
      onSaved?.(res?.message || 'PayU gateway updated!');
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save PayU credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCallback = () => {
    if (!configMeta.callback_url) return;
    navigator.clipboard.writeText(configMeta.callback_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                PayU India Payment Gateway
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Configure Merchant Key &amp; Salt for 3M / 6M / 1Y subscription checkouts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>Loading PayU settings...</span>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${configMeta.is_configured ? 'text-emerald-500' : 'text-amber-500'}`} />
                  <span className="font-bold text-slate-700 dark:text-zinc-200">
                    {configMeta.is_configured
                      ? `Connected (${configMeta.source === 'database' ? 'Database' : '.env'})`
                      : 'Not Configured Yet'}
                  </span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    form.mode === 'live'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {form.mode === 'live' ? 'Live' : 'Test Sandbox'}
                </span>
              </div>

              {/* Environment Mode */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Gateway Environment
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'test', label: 'Test / Sandbox', sub: 'test.payu.in' },
                    { id: 'live', label: 'Live / Production', sub: 'secure.payu.in' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, mode: m.id }))}
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        form.mode === m.id
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="text-xs font-black text-slate-900 dark:text-white">{m.label}</div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">{m.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Merchant Key */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  PayU Merchant Key *
                </label>
                <input
                  type="text"
                  required
                  value={form.merchant_key}
                  onChange={(e) => setForm((prev) => ({ ...prev, merchant_key: e.target.value }))}
                  placeholder="Paste your PayU Merchant Key"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              {/* Merchant Salt */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  PayU Merchant Salt (v1 / 256-bit) {configMeta.has_salt ? '(leave blank to keep existing)' : '*'}
                </label>
                <div className="relative">
                  <input
                    type={showSalt ? 'text' : 'password'}
                    value={form.merchant_salt}
                    onChange={(e) => setForm((prev) => ({ ...prev, merchant_salt: e.target.value }))}
                    placeholder={configMeta.has_salt ? `Saved: ${configMeta.masked_salt}` : 'Paste your PayU Merchant Salt'}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSalt((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showSalt ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Webhook / Callback URL info */}
              {configMeta.callback_url && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    PayU Webhook / Return Callback URL (surl &amp; furl)
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[11px] font-mono text-blue-600 dark:text-blue-400 truncate">
                      {configMeta.callback_url}
                    </code>
                  <button
                    type="button"
                    onClick={handleCopyCallback}
                    className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-zinc-800 text-[10px] font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1 shrink-0"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              )}

              {testResult && (
                <div
                  className={`p-3 rounded-2xl border text-xs font-medium space-y-1.5 ${
                    testResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <div>{testResult.message}</div>
                  {testResult.suggestedMode && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, mode: testResult.suggestedMode }))}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Switch Mode to {testResult.suggestedMode.toUpperCase()}
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              disabled={loading || testing || saving}
              onClick={handleTestCredentials}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5 text-blue-500" />}
              <span>{testing ? 'Verifying...' : 'Verify with PayU'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || saving}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-lg shadow-blue-600/25 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : 'Save PayU Credentials'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
