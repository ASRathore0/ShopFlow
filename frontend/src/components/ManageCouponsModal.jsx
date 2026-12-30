import React, { useState, useEffect, useCallback } from 'react';
import {
  X, Tag, Plus, Sparkles, Copy, Check, Trash2, Power, Loader2,
  Calendar, Percent, IndianRupee, AlertCircle, Edit3, Users
} from 'lucide-react';
import { superAdminService } from '../services/superAdminService';
import { DEFAULT_PLANS, BILLING_CYCLES } from '../utils/subscriptionPlans';

const EMPTY_FORM = {
  code: '',
  description: '',
  discount_type: 'percent',
  discount_value: '20',
  max_discount_amount: '',
  min_amount: '',
  max_uses: '',
  expires_at: '',
  applicable_plans: [],
  applicable_cycles: [],
  is_active: true,
};

const STATUS_BADGE = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  expired: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  exhausted: 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-300 dark:border-zinc-700',
  disabled: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
};

function generateRandomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SF${rand}`;
}

export default function ManageCouponsModal({ isOpen, onClose, onNotify }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await superAdminService.getCoupons();
      if (res?.data) setCoupons(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setError('');
      loadCoupons();
    }
  }, [isOpen, loadCoupons]);

  if (!isOpen) return null;

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, code: generateRandomCode() });
    setError('');
    setShowForm(true);
  };

  const openEditForm = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || '',
      description: coupon.description || '',
      discount_type: coupon.discount_type || 'percent',
      discount_value: String(coupon.discount_value ?? ''),
      max_discount_amount: coupon.max_discount_amount ?? '',
      min_amount: coupon.min_amount ?? '',
      max_uses: coupon.max_uses ?? '',
      expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 10) : '',
      applicable_plans: Array.isArray(coupon.applicable_plans) ? coupon.applicable_plans : [],
      applicable_cycles: Array.isArray(coupon.applicable_cycles) ? coupon.applicable_cycles : [],
      is_active: Boolean(coupon.is_active),
    });
    setError('');
    setShowForm(true);
  };

  const toggleArrayValue = (field, value) => {
    setForm((prev) => {
      const curr = prev[field] || [];
      return {
        ...prev,
        [field]: curr.includes(value) ? curr.filter((x) => x !== value) : [...curr, value],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
        discount_type: form.discount_type,
        discount_value: parseFloat(form.discount_value),
        max_discount_amount: form.discount_type === 'percent' && form.max_discount_amount !== ''
          ? parseFloat(form.max_discount_amount)
          : null,
        min_amount: form.min_amount !== '' ? parseFloat(form.min_amount) : null,
        max_uses: form.max_uses !== '' ? parseInt(form.max_uses, 10) : null,
        expires_at: form.expires_at ? `${form.expires_at}T23:59:59` : null,
        applicable_plans: form.applicable_plans.length > 0 ? form.applicable_plans : null,
        applicable_cycles: form.applicable_cycles.length > 0 ? form.applicable_cycles : null,
        is_active: form.is_active,
      };

      const res = editingId
        ? await superAdminService.updateCoupon(editingId, payload)
        : await superAdminService.createCoupon(payload);

      if (res?.status === 'success') {
        onNotify?.(res.message || 'Coupon saved!');
        setShowForm(false);
        setEditingId(null);
        loadCoupons();
      }
    } catch (err) {
      const errs = err?.response?.data?.errors;
      const first = errs ? Object.values(errs).flat()[0] : null;
      setError(first || err?.response?.data?.message || 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      const res = await superAdminService.toggleCoupon(coupon.id);
      if (res?.status === 'success') {
        onNotify?.(res.message);
        loadCoupons();
      }
    } catch (err) {
      onNotify?.(err?.response?.data?.message || 'Failed to toggle coupon.', 'error');
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}" permanently?`)) return;
    try {
      const res = await superAdminService.deleteCoupon(coupon.id);
      if (res?.status === 'success') {
        onNotify?.(res.message);
        loadCoupons();
      }
    } catch (err) {
      onNotify?.(err?.response?.data?.message || 'Failed to delete coupon.', 'error');
    }
  };

  const handleCopy = (coupon) => {
    navigator.clipboard?.writeText(coupon.code);
    setCopiedId(coupon.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 dark:bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="bg-white dark:bg-[#121215] border-t sm:border border-slate-200 dark:border-zinc-800 w-full sm:max-w-2xl rounded-t-[28px] sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                Coupon &amp; Promo Manager
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                Generate, manage limits, and expire discount codes for store onboarding
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {showForm ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-violet-600 dark:text-violet-400">
                  {editingId ? `Edit Coupon: ${form.code}` : 'Create New Coupon Code'}
                </h4>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditingId(null); setError(''); }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  Back to list
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Coupon Code *</label>
                    {!editingId && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, code: generateRandomCode() })}
                        className="text-[11px] font-bold text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Generate
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingId)}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. LAUNCH20"
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold uppercase disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Expiry Date <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Description <span className="text-slate-400 font-normal">(Internal note)</span>
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="e.g. New Year Launch 20% Off"
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">Discount Type</label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discount_type: 'percent' })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${form.discount_type === 'percent' ? 'bg-violet-600 text-white' : 'text-slate-600 dark:text-zinc-400'}`}
                    >
                      <Percent className="w-3 h-3" /> % Off
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discount_type: 'fixed' })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${form.discount_type === 'fixed' ? 'bg-violet-600 text-white' : 'text-slate-600 dark:text-zinc-400'}`}
                    >
                      <IndianRupee className="w-3 h-3" /> Flat
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    {form.discount_type === 'percent' ? 'Percent (1–99) *' : 'Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={form.discount_type === 'percent' ? '99' : undefined}
                    step="any"
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Max Uses <span className="text-slate-400 font-normal">(Blank=∞)</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.max_uses}
                    onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {form.discount_type === 'percent' && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                      Max Discount Cap ₹ <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 2000"
                      value={form.max_discount_amount}
                      onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Min Plan Amount ₹ <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 2000"
                    value={form.min_amount}
                    onChange={(e) => setForm({ ...form, min_amount: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs"
                  />
                </div>
              </div>

              {/* Applicable plans & cycles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Plans <span className="font-normal">(None selected = All)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_PLANS.map((p) => {
                      const active = form.applicable_plans.includes(p.slug);
                      return (
                        <button
                          key={p.slug}
                          type="button"
                          onClick={() => toggleArrayValue('applicable_plans', p.slug)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${active ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'}`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Durations <span className="font-normal">(None selected = All)</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BILLING_CYCLES.map((c) => {
                      const active = form.applicable_cycles.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleArrayValue('applicable_cycles', c.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${active ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'}`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditingId(null); }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-md shadow-violet-600/20"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{editingId ? 'Save Changes' : 'Create Coupon'}</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                  {coupons.length} {coupons.length === 1 ? 'coupon' : 'coupons'} total
                </span>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="py-2 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-violet-600/20 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate Coupon</span>
                </button>
              </div>

              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                  <span>Loading coupons...</span>
                </div>
              ) : coupons.length === 0 ? (
                <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl space-y-2">
                  <Tag className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">No coupons created yet</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Click &ldquo;Generate Coupon&rdquo; to offer discounts on onboarding plans.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {coupons.map((c) => {
                    const status = c.status_label || (c.is_active ? 'active' : 'disabled');
                    const discountLabel = c.discount_type === 'percent'
                      ? `${c.discount_value}% OFF${c.max_discount_amount ? ` (up to ₹${Number(c.max_discount_amount).toLocaleString('en-IN')})` : ''}`
                      : `₹${Number(c.discount_value).toLocaleString('en-IN')} OFF`;
                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(c)}
                              title="Copy code"
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-mono text-xs font-black text-slate-900 dark:text-white hover:border-violet-500 cursor-pointer"
                            >
                              <span>{c.code}</span>
                              {copiedId === c.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-400" />}
                            </button>
                            <span className="text-xs font-extrabold text-violet-600 dark:text-violet-400">
                              {discountLabel}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${STATUS_BADGE[status] || STATUS_BADGE.disabled}`}>
                              {status}
                            </span>
                          </div>
                          {c.description && (
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">{c.description}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 dark:text-zinc-400 font-medium">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              Used: <strong className="text-slate-700 dark:text-zinc-200">{c.used_count}</strong> / {c.max_uses ?? '∞'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {c.expires_at ? `Expires ${new Date(c.expires_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : 'No expiry'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(c)}
                            title="Edit coupon"
                            className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:text-blue-600 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggle(c)}
                            title={c.is_active ? 'Disable coupon' : 'Enable coupon'}
                            className={`p-2 rounded-xl border cursor-pointer ${c.is_active ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-600' : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-600'}`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            title="Delete coupon"
                            className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
