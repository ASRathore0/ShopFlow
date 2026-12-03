import React, { useState, useEffect } from 'react';
import {
  X, KeyRound, Copy, Check, Eye, EyeOff, Loader2, AlertCircle, Sparkles,
  UserPlus, ShieldCheck, Mail, User, Phone, CheckCircle2
} from 'lucide-react';
import { superAdminService } from '../services/superAdminService';

export default function ResetOwnerPasswordModal({ isOpen, shop, onClose, onSuccess }) {
  const [activeTab, setActiveTab] = useState('create'); // 'create' | 'reset'
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Create credential state
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'shop_owner',
    password: '',
  });
  const [createdCredential, setCreatedCredential] = useState(null);

  // Reset password state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadAccounts = async () => {
    if (!shop?.id) return;
    setLoadingAccounts(true);
    try {
      const res = await superAdminService.getShopCredentials(shop.id);
      const list = res?.data || [];
      setAccounts(list);
      const primary = list.find((a) => a.role === 'shop_owner') || list[0];
      setSelectedUserId(primary ? String(primary.id) : '');
    } catch (err) {
      console.error('Failed to load shop credentials:', err);
      setAccounts([]);
    } finally {
      setLoadingAccounts(false);
    }
  };

  useEffect(() => {
    if (isOpen && shop?.id) {
      setError('');
      setCreatedCredential(null);
      setPassword('');
      setShowPassword(false);
      setCopied(false);
      setCreateForm({
        name: `${shop.name || 'Store'} Owner`,
        email: '',
        phone: shop.phone || '',
        role: 'shop_owner',
        password: '',
      });
      setActiveTab('create');
      loadAccounts();
    }
  }, [isOpen, shop?.id]);

  if (!isOpen || !shop) return null;

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#';
    let res = '';
    for (let i = 0; i < 10; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return res;
  };

  const handleGenerate = () => {
    const pwd = generateRandomPassword();
    if (activeTab === 'create') {
      setCreateForm((prev) => ({ ...prev, password: pwd }));
    } else {
      setPassword(pwd);
    }
    setShowPassword(true);
  };

  const handleCopyText = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.name.trim()) {
      setError('Account holder name is required.');
      return;
    }
    if (!createForm.email.trim()) {
      setError('Login email address is required.');
      return;
    }
    if (!createForm.password || createForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await superAdminService.createShopCredential(shop.id, {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone?.trim() || undefined,
        role: createForm.role,
        password: createForm.password,
      });

      if (res && res.status === 'success') {
        const createdUser = res.data?.user || {};
        setCreatedCredential({
          name: createdUser.name || createForm.name,
          email: createdUser.email || createForm.email,
          role: createdUser.role || createForm.role,
          password: res.data?.plain_password || createForm.password,
        });
        await loadAccounts();
        onSuccess?.(res.message || 'Shop login credentials created successfully!');
      } else {
        setError(res?.message || 'Failed to create shop credentials.');
      }
    } catch (err) {
      console.error(err);
      const apiErrors = err.response?.data?.errors;
      const firstValidationMsg = apiErrors ? Object.values(apiErrors).flat()[0] : null;
      setError(firstValidationMsg || err.response?.data?.message || 'Failed to create shop credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await superAdminService.resetOwnerPassword(
        shop.id,
        password,
        selectedUserId ? Number(selectedUserId) : null
      );
      if (res && res.status === 'success') {
        onSuccess?.(res.message || 'Password successfully updated!');
        onClose();
      } else {
        setError(res?.message || 'Failed to update password.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Error updating password.');
    } finally {
      setLoading(false);
    }
  };

  const selectedAccount = accounts.find((a) => String(a.id) === String(selectedUserId));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#18181B] rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Shop Login Credentials
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium truncate">
                {shop.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-zinc-800 bg-white dark:bg-[#18181B] flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('create');
              setError('');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'create'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Credentials</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('reset');
              setError('');
              setCreatedCredential(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'reset'
                ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Reset Password ({accounts.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Existing Linked Accounts Summary */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 tracking-wider">
                Active Store Login Accounts
              </span>
              {loadingAccounts && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />}
            </div>

            {accounts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                No login accounts linked to this store yet. Create one below.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800/80 border border-slate-200/70 dark:border-zinc-700/70 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{acc.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {acc.email}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                      acc.role === 'shop_owner'
                        ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                        : acc.role === 'manager'
                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {acc.role?.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeTab === 'create' ? (
            createdCredential ? (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs sm:text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Credentials Ready to Share!</span>
                </div>

                <div className="space-y-1.5 text-xs bg-white dark:bg-zinc-900 p-3 rounded-xl border border-emerald-200/70 dark:border-zinc-800">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-zinc-400">Name:</span>
                    <strong className="text-slate-900 dark:text-white">{createdCredential.name}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-zinc-400">Role:</span>
                    <strong className="capitalize text-slate-900 dark:text-white">
                      {createdCredential.role.replace('_', ' ')}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-zinc-400">Email:</span>
                    <strong className="font-mono text-slate-900 dark:text-white">{createdCredential.email}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-zinc-400">Password:</span>
                    <strong className="font-mono text-emerald-600 dark:text-emerald-400">{createdCredential.password}</strong>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        `ShopFlow Login Credentials\nStore: ${shop.name}\nEmail: ${createdCredential.email}\nPassword: ${createdCredential.password}\nRole: ${createdCredential.role}\nLogin: ${window.location.origin}/login`
                      )
                    }
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy Credentials'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedCredential(null);
                      setCreateForm((prev) => ({ ...prev, email: '', password: '' }));
                    }}
                    className="py-2 px-3 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    Add Another
                  </button>
                </div>
              </div>
            ) : (
              <form id="create-credential-form" onSubmit={handleCreateSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                      Account Name *
                    </label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                      <input
                        type="text"
                        value={createForm.name}
                        onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                        placeholder="e.g. Rajesh Verma"
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                      Access Role *
                    </label>
                    <select
                      value={createForm.role}
                      onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="shop_owner">Shop Owner (Full Admin)</option>
                      <option value="manager">Store Manager</option>
                      <option value="staff">Floor Staff</option>
                      <option value="cashier">POS Cashier</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                      Login Email *
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                      <input
                        type="email"
                        value={createForm.email}
                        onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                        placeholder="owner@store.com"
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                      Phone (Optional)
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                      <input
                        type="text"
                        value={createForm.phone}
                        onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      Login Password * (Min. 6 chars)
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Generate Random</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-3.5 pr-20 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      {createForm.password && (
                        <button
                          type="button"
                          onClick={() => handleCopyText(createForm.password)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                          title="Copy Password"
                        >
                          {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )
          ) : (
            <form id="reset-password-form" onSubmit={handleResetSubmit} className="space-y-4">
              {accounts.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Select Account to Reset
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.email} ({acc.role?.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                  {selectedAccount && (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                      Updating password for <strong className="text-slate-800 dark:text-zinc-200">{selectedAccount.name}</strong>
                    </p>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    New Password *
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Random</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-20 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    {password && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(password)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                        title="Copy Password"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            {createdCredential ? 'Done' : 'Cancel'}
          </button>

          {activeTab === 'create' && !createdCredential && (
            <button
              type="submit"
              form="create-credential-form"
              disabled={loading || !createForm.email || !createForm.password}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>Create Shop Credentials</span>
            </button>
          )}

          {activeTab === 'reset' && (
            <button
              type="submit"
              form="reset-password-form"
              disabled={loading || !password || accounts.length === 0}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>Set New Password</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
