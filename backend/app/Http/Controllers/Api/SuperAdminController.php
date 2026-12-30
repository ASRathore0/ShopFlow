<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerRequest;
use App\Models\CustomerSession;
use App\Models\Employee;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Shop;
use App\Models\ShopUser;
use App\Models\Subscription;
use App\Models\User;
use App\Services\ShopOnboardingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SuperAdminController extends Controller
{
    protected function ensureSuperAdmin(Request $request)
    {
        $user = $request->user();
        if (!$user || $user->role !== 'super_admin') {
            abort(response()->json([
                'status' => 'error',
                'message' => 'Access denied. Only Super Administrators can perform this action.',
            ], 403));
        }
    }

    public function dashboard(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $totalShops = Shop::count();
        $activeShops = Shop::where('is_active', true)->count();
        $totalCustomers = CustomerSession::count();
        $requestsToday = CustomerRequest::whereDate('created_at', today())->count();
        $activeStaff = Employee::where('status', 'online')->count();
        $totalUsers = User::count();

        $paidTotal = (float) Payment::where('status', 'completed')->sum('amount');
        $monthlyRevenue = $paidTotal > 0 ? $paidTotal : (float) Subscription::with('plan')
            ->where('status', 'active')
            ->get()
            ->sum(fn ($s) => (float) ($s->plan?->price ?? 0));

        $shopGrowth = [
            ['month' => 'Jan', 'shops' => 12, 'requests' => 1200],
            ['month' => 'Feb', 'shops' => 18, 'requests' => 2400],
            ['month' => 'Mar', 'shops' => 25, 'requests' => 3800],
            ['month' => 'Apr', 'shops' => 32, 'requests' => 5400],
            ['month' => 'May', 'shops' => 45, 'requests' => 8100],
            ['month' => 'Jun', 'shops' => 58, 'requests' => 11200],
            ['month' => 'Jul', 'shops' => 74, 'requests' => 16500],
        ];

        $planDistribution = Plan::where('is_active', true)->orderBy('price')->get()->map(fn ($p) => [
            'name' => "{$p->name} (₹" . number_format((float) $p->price, 0) . '/mo)',
            'count' => $p->subscriptions()->count(),
        ])->values();

        $recentShops = Shop::with('subscription.plan')->withCount(['products', 'employees'])->orderBy('created_at', 'desc')->take(6)->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'metrics' => [
                    'total_shops' => $totalShops,
                    'active_shops' => $activeShops,
                    'total_customers' => max(42, $totalCustomers),
                    'requests_today' => max(18, $requestsToday),
                    'active_staff' => max(6, $activeStaff),
                    'monthly_revenue' => $monthlyRevenue,
                    'total_users' => $totalUsers,
                ],
                'shop_growth' => $shopGrowth,
                'plan_distribution' => $planDistribution,
                'recent_shops' => $recentShops,
            ],
        ]);
    }

    public function listShops(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $shops = Shop::with([
            'subscription.plan',
            'users' => function ($q) {
                $q->where('users.role', '!=', 'super_admin')
                  ->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.status');
            },
        ])->withCount(['products', 'employees', 'customerRequests'])->orderBy('created_at', 'desc')->get();

        return response()->json([
            'status' => 'success',
            'data' => $shops,
        ]);
    }

    public function createShop(Request $request, ShopOnboardingService $onboardingService, \App\Services\PayUService $payUService)
    {
        $this->ensureSuperAdmin($request);

        $request->validate([
            'shop_name' => 'nullable|string|max:255',
            'name' => 'nullable|string|max:255',
            'shop_type' => 'nullable|string',
            'email' => 'required|email',
            'owner_name' => 'nullable|string',
            'password' => 'nullable|string|min:6',
            'phone' => 'nullable|string',
            'address' => 'nullable|string',
            'plan_id' => 'nullable',
            'plan_slug' => 'nullable|string',
            'checkout_mode' => 'nullable|string|in:trial,pay_now',
            'billing_cycle' => 'nullable|string|in:3_months,6_months,1_year',
            'payment_method' => 'nullable|string|in:upi,card,netbanking,payu',
            'payment_gateway' => 'nullable|string|in:payu,manual',
            'skip_payment' => 'nullable|boolean',
            'frontend_origin' => 'nullable|string|max:255',
            'coupon_code' => 'nullable|string|max:50',
            'transaction_reference' => 'nullable|string|max:120',
        ]);

        $skipPayment = $request->boolean('skip_payment');
        $usePayU = (!$skipPayment && $request->checkout_mode === 'pay_now' && $request->payment_gateway === 'payu');
        if ($usePayU) {
            $creds = $payUService->getCredentials();
            if (!$creds['is_configured']) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'PayU gateway is not configured yet. Please save your PayU credentials first.',
                ], 422);
            }
        }

        $shopName = $request->shop_name ?: ($request->name ?: 'New Retail Store');

        $planId = $request->plan_id;
        if (!$planId && $request->plan_slug) {
            $plan = Plan::where('slug', $request->plan_slug)->first();
            if ($plan) {
                $planId = $plan->id;
            }
        }
        if (!$planId) {
            $defaultPlan = Plan::where('slug', 'growth')->first() ?? Plan::first();
            $planId = $defaultPlan ? $defaultPlan->id : null;
        }

        $frontendOrigin = trim((string) ($request->frontend_origin ?: $request->header('Origin', '')));
        if ($frontendOrigin === '' || !preg_match('#^https?://[a-zA-Z0-9.-]+(:\d+)?$#', rtrim($frontendOrigin, '/'))) {
            $frontendOrigin = rtrim((string) (config('services.payu.frontend_url') ?: $request->getSchemeAndHttpHost()), '/');
        }

        $data = [
            'shop_name' => $shopName,
            'name' => $shopName,
            'shop_type' => $request->shop_type ?: 'electronics',
            'email' => $request->email,
            'owner_name' => $request->owner_name ?: ($shopName . ' Admin'),
            'password' => $request->password ?: 'password123',
            'phone' => $request->phone,
            'address' => $request->address,
            'plan_id' => $planId,
            'checkout_mode' => $request->checkout_mode ?: 'trial',
            'billing_cycle' => $request->billing_cycle ?: '3_months',
            'payment_method' => $request->payment_method ?: 'upi',
            'payment_gateway' => $usePayU ? 'payu' : 'manual',
            'skip_payment_record' => $skipPayment,
            'frontend_origin' => rtrim($frontendOrigin, '/'),
            'coupon_code' => $request->coupon_code,
            'transaction_reference' => $request->transaction_reference,
        ];

        if ($usePayU) {
            $callbackUrl = rtrim($request->getSchemeAndHttpHost(), '/') . '/api/payments/payu/callback';
            try {
                $deferred = $payUService->initiateDeferredOnboarding($data, $callbackUrl);
            } catch (\InvalidArgumentException $e) {
                return response()->json([
                    'status' => 'error',
                    'message' => $e->getMessage(),
                ], 422);
            }

            return response()->json([
                'status' => 'success',
                'deferred_onboarding' => true,
                'message' => 'Redirecting to PayU payment gateway. The store will be created once payment succeeds.',
                'payment' => $deferred['payment'],
                'payu_checkout' => $deferred['payu_checkout'],
            ], 201);
        }

        $result = $onboardingService->onboard($data);
        $shop = $result['shop'];
        $payment = $result['payment'] ?? null;
        $owner = $result['user'];

        return response()->json([
            'status' => 'success',
            'message' => 'Shop onboarded successfully with starter catalog and locations!',
            'data' => $shop->load([
                'subscription.plan',
                'users' => function ($q) {
                    $q->where('users.role', '!=', 'super_admin')
                      ->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.status');
                },
            ]),
            'shop' => $shop,
            'subscription' => $result['subscription'] ?? $shop->subscription,
            'payment' => $payment,
            'payu_checkout' => null,
            'owner' => $owner,
            'initial_password' => $result['plain_password'],
        ], 201);
    }

    public function listPlans(Request $request)
    {
        $this->ensureSuperAdmin($request);

        return response()->json([
            'status' => 'success',
            'data' => Plan::orderBy('price')->get(),
        ]);
    }

    public function showShop(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::with([
            'subscription.plan',
            'users' => function ($q) {
                $q->wherePivot('role', 'shop_owner');
            }
        ])->withCount(['products', 'employees', 'customerRequests', 'categories', 'orders'])
          ->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $shop,
        ]);
    }

    public function updateShop(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'slug' => 'sometimes|required|string|max:255|unique:shops,slug,' . $shop->id,
            'shop_type' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
            'opening_hours' => 'nullable|string|max:100',
            'brand_color' => 'nullable|string|max:30',
            'is_active' => 'sometimes|boolean',
            'is_open' => 'sometimes|boolean',
            'billing_enabled' => 'sometimes|boolean',
            'bill_tagline' => 'nullable|string|max:255',
            'bill_terms' => 'nullable|string|max:500',
            'announcement' => 'nullable|string|max:255',
        ]);

        if ($request->has('slug')) {
            $validated['slug'] = Str::slug($validated['slug']);
        }

        if ($request->has('announcement')) {
            $portalSettings = $shop->customer_portal_settings ?: [];
            $portalSettings['announcement'] = $request->announcement;
            $validated['customer_portal_settings'] = $portalSettings;
            unset($validated['announcement']);
        }

        $shop->update($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Shop updated successfully.',
            'data' => $shop->fresh()->load('subscription.plan')->loadCount(['products', 'employees', 'customerRequests']),
        ]);
    }

    public function updatePlan(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $request->validate([
            'plan_id' => 'required|exists:plans,id',
            'status' => 'nullable|string|in:active,trialing,past_due,cancelled',
            'billing_cycle' => 'nullable|string|in:trial,3_months,6_months,1_year',
        ]);

        $plan = Plan::findOrFail($request->plan_id);
        $status = $request->status ?: 'active';
        $cycle = $request->billing_cycle ?: ($status === 'trialing' ? 'trial' : '3_months');
        if ($status !== 'trialing' && !in_array($cycle, Plan::VALID_CYCLES, true)) {
            $cycle = '3_months';
        }

        $trialDays = (int) ($plan->trial_days ?: Plan::DEFAULT_TRIAL_DAYS);
        $startsAt = now();
        $endsAt = $status === 'trialing'
            ? now()->addDays($trialDays)
            : now()->addMonths(Plan::getCycleMonths($cycle));
        $trialEndsAt = $status === 'trialing' ? $endsAt : null;
        $amountPaid = $status === 'trialing' ? 0.00 : $plan->getCycleAmount($cycle);

        if ($shop->subscription_id && $shop->subscription) {
            $subscription = $shop->subscription;
            $subscription->update([
                'plan_id' => $plan->id,
                'status' => $status,
                'billing_cycle' => $cycle,
                'amount_paid' => $amountPaid,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'trial_ends_at' => $trialEndsAt,
            ]);
        } else {
            $subscription = Subscription::create([
                'plan_id' => $plan->id,
                'status' => $status,
                'billing_cycle' => $cycle,
                'amount_paid' => $amountPaid,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'trial_ends_at' => $trialEndsAt,
            ]);
            $shop->subscription_id = $subscription->id;
            $shop->save();
        }

        return response()->json([
            'status' => 'success',
            'message' => "Shop subscription plan updated to {$plan->name}.",
            'data' => $shop->fresh()->load('subscription.plan')->loadCount(['products', 'employees', 'customerRequests']),
        ]);
    }

    public function toggleShopStatus(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);
        $shop->is_active = !$shop->is_active;
        $shop->save();

        $statusStr = $shop->is_active ? 'activated' : 'suspended';

        return response()->json([
            'status' => 'success',
            'message' => "Shop '{$shop->name}' has been {$statusStr}.",
            'data' => $shop->fresh()->load('subscription.plan')->loadCount(['products', 'employees', 'customerRequests']),
        ]);
    }

    public function toggleShopBilling(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);
        $shop->billing_enabled = !$shop->billing_enabled;
        $shop->save();

        $statusStr = $shop->billing_enabled ? 'enabled' : 'disabled';

        return response()->json([
            'status' => 'success',
            'message' => "Billing feature for '{$shop->name}' has been {$statusStr}.",
            'data' => $shop->fresh()->load('subscription.plan')->loadCount(['products', 'employees', 'customerRequests']),
        ]);
    }

    public function toggleShopSoundbox(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);
        $shop->soundbox_enabled = !$shop->soundbox_enabled;
        $shop->save();

        $statusStr = $shop->soundbox_enabled ? 'enabled' : 'disabled';

        return response()->json([
            'status' => 'success',
            'message' => "Direct Soundbox Sync for '{$shop->name}' has been {$statusStr}.",
            'data' => $shop->fresh()->load('subscription.plan')->loadCount(['products', 'employees', 'customerRequests']),
        ]);
    }

    public function getWhatsAppConfig(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => [
                'shop_id' => $shop->id,
                'shop_name' => $shop->name,
                'whatsapp_provider' => $shop->whatsapp_provider ?: 'none',
                'auto_send_whatsapp_bill' => (bool) ($shop->auto_send_whatsapp_bill ?? true),
                'whatsapp_config' => $shop->whatsapp_config ?: [
                    'meta_phone_number_id' => '',
                    'meta_waba_id' => '',
                    'meta_access_token' => '',
                    'meta_template_name' => '',
                    'twilio_account_sid' => '',
                    'twilio_auth_token' => '',
                    'twilio_from_number' => '',
                ],
            ],
        ]);
    }

    public function updateWhatsAppConfig(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $request->validate([
            'whatsapp_provider' => 'required|in:none,meta,twilio',
            'auto_send_whatsapp_bill' => 'nullable|boolean',
            'whatsapp_config' => 'nullable|array',
        ]);

        $shop->whatsapp_provider = $request->whatsapp_provider;
        $shop->auto_send_whatsapp_bill = $request->boolean('auto_send_whatsapp_bill', true);
        $shop->whatsapp_config = $request->input('whatsapp_config', []);
        $shop->save();

        return response()->json([
            'status' => 'success',
            'message' => "WhatsApp configuration for '{$shop->name}' updated successfully.",
            'data' => [
                'whatsapp_provider' => $shop->whatsapp_provider,
                'auto_send_whatsapp_bill' => $shop->auto_send_whatsapp_bill,
                'whatsapp_config' => $shop->whatsapp_config,
            ],
        ]);
    }

    public function getLiveDemoUrl(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $url = \App\Models\Setting::whereNull('shop_id')
            ->where('group', 'marketing')
            ->where('key', 'live_demo_url')
            ->value('value') ?: '/shop/abc-electronics';

        return response()->json([
            'status' => 'success',
            'data' => ['live_demo_url' => $url],
        ]);
    }

    public function updateLiveDemoUrl(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $validated = $request->validate([
            'live_demo_url' => 'required|string|max:500',
        ]);

        $raw = trim($validated['live_demo_url']);
        if (!str_starts_with($raw, '/') && !preg_match('#^https?://#i', $raw)) {
            $raw = '/shop/' . ltrim($raw, '/');
        }

        \App\Models\Setting::updateOrCreate(
            ['shop_id' => null, 'key' => 'live_demo_url'],
            ['value' => $raw, 'group' => 'marketing']
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Hero Live Demo URL updated successfully!',
            'data' => ['live_demo_url' => $raw],
        ]);
    }

    public function testWhatsAppConfig(Request $request, $id, \App\Services\WhatsAppBillService $waService)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $request->validate([
            'test_phone' => 'required|string|min:8|max:20',
            'whatsapp_provider' => 'required|in:meta,twilio',
            'whatsapp_config' => 'required|array',
        ]);

        $result = $waService->sendTestMessage(
            $shop,
            $request->test_phone,
            $request->whatsapp_provider,
            $request->whatsapp_config
        );

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'data' => $result,
            'message' => $result['message'] ?? ($result['success'] ? 'Test message dispatched!' : 'Failed to send test message.'),
        ]);
    }

    public function deleteShop(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);
        $shopName = $shop->name;

        \Illuminate\Support\Facades\DB::transaction(function () use ($shop) {
            // Null out any users whose active session points to this shop
            User::where('current_shop_id', $shop->id)->update(['current_shop_id' => null]);

            $subId = $shop->subscription_id;

            // Delete the shop (cascades related products, locations, employees, etc.)
            $shop->delete();

            // Clean up subscription if orphaned
            if ($subId) {
                Subscription::where('id', $subId)->delete();
            }
        });

        return response()->json([
            'status' => 'success',
            'message' => "Store '{$shopName}' and its associated records were permanently deleted.",
        ]);
    }

    public function getShopCredentials(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $accounts = $shop->users()
            ->where('users.role', '!=', 'super_admin')
            ->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.status')
            ->get()
            ->map(function ($u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'role' => $u->pivot->role ?? $u->role,
                    'status' => $u->status,
                ];
            })
            ->values();

        return response()->json([
            'status' => 'success',
            'data' => $accounts,
        ]);
    }

    public function createShopCredential(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:255',
            'password' => 'required|string|min:6',
            'role' => 'nullable|string|in:shop_owner,manager,staff,cashier',
            'phone' => 'nullable|string|max:30',
        ]);

        $assignRole = $validated['role'] ?? 'shop_owner';
        $plainPassword = $validated['password'];

        $existingUser = User::where('email', $validated['email'])->first();
        if ($existingUser && $existingUser->role === 'super_admin') {
            return response()->json([
                'status' => 'error',
                'message' => 'This email belongs to a Platform Super-Admin account. Please use a store-specific email address.',
            ], 422);
        }

        $user = DB::transaction(function () use ($shop, $validated, $assignRole, $plainPassword, $existingUser) {
            if ($existingUser) {
                $existingUser->name = $validated['name'];
                if (!empty($validated['phone'])) {
                    $existingUser->phone = $validated['phone'];
                }
                $existingUser->role = $assignRole;
                $existingUser->status = 'active';
                $existingUser->current_shop_id = $shop->id;
                $existingUser->password = Hash::make($plainPassword);
                $existingUser->save();
                $targetUser = $existingUser;
            } else {
                $targetUser = User::create([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'] ?? null,
                    'role' => $assignRole,
                    'status' => 'active',
                    'current_shop_id' => $shop->id,
                    'password' => Hash::make($plainPassword),
                ]);
            }

            ShopUser::updateOrCreate(
                ['shop_id' => $shop->id, 'user_id' => $targetUser->id],
                ['role' => $assignRole, 'is_active' => true]
            );

            $empCode = 'EMP-' . $shop->id . '-' . strtoupper(Str::random(4));
            Employee::firstOrCreate(
                ['shop_id' => $shop->id, 'user_id' => $targetUser->id],
                [
                    'employee_code' => $empCode,
                    'name' => $targetUser->name,
                    'email' => $targetUser->email,
                    'phone' => $targetUser->phone,
                    'role' => $assignRole,
                    'status' => 'online',
                    'assigned_zone' => 'Main Showroom Floor',
                ]
            );

            return $targetUser;
        });

        return response()->json([
            'status' => 'success',
            'message' => "Login credentials created for '{$user->name}' ({$user->email}).",
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $assignRole,
                    'status' => $user->status,
                ],
                'plain_password' => $plainPassword,
            ],
        ], 201);
    }

    public function resetOwnerPassword(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);

        $shop = Shop::findOrFail($id);

        $request->validate([
            'password' => 'required|string|min:6',
            'user_id' => 'nullable|integer',
        ]);

        // Find the target account (specific user_id if chosen, otherwise owner user)
        $targetUser = null;
        if ($request->filled('user_id')) {
            $targetUser = $shop->users()
                ->where('users.id', $request->user_id)
                ->where('users.role', '!=', 'super_admin')
                ->first();
        }

        if (!$targetUser) {
            $targetUser = $shop->users()
                ->wherePivot('role', 'shop_owner')
                ->where('users.role', '!=', 'super_admin')
                ->first();
        }

        if (!$targetUser) {
            $targetUser = $shop->users()
                ->where('users.role', '!=', 'super_admin')
                ->first();
        }

        if (!$targetUser && $shop->email) {
            $candidate = User::where('email', $shop->email)->where('role', '!=', 'super_admin')->first();
            if ($candidate) {
                $targetUser = $candidate;
            }
        }

        if (!$targetUser) {
            return response()->json([
                'status' => 'error',
                'message' => 'No login account found for this shop. Use "Create Credentials" to create one.',
            ], 404);
        }

        $targetUser->password = Hash::make($request->password);
        $targetUser->save();

        return response()->json([
            'status' => 'success',
            'message' => "Password for '{$targetUser->name}' ({$targetUser->email}) has been updated successfully.",
            'data' => [
                'user_id' => $targetUser->id,
                'name' => $targetUser->name,
                'email' => $targetUser->email,
            ],
        ]);
    }

    public function listUsers(Request $request)
    {
        $this->ensureSuperAdmin($request);

        return response()->json([
            'status' => 'success',
            'data' => User::with('currentShop')->orderBy('created_at', 'desc')->get(),
        ]);
    }
}
