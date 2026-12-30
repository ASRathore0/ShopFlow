<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Shop;
use App\Models\User;
use App\Services\ShopOnboardingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::with(['currentShop', 'employee'])->where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ]);
        }

        // Set current shop if not set
        if (!$user->current_shop_id) {
            $firstShop = $user->shops()->first() ?? Shop::first();
            if ($firstShop) {
                $user->current_shop_id = $firstShop->id;
                $user->save();
            }
        }
        $user->load(['currentShop', 'employee', 'shops']);

        // Make employee online if staff
        if ($user->employee) {
            $user->employee->update(['status' => 'online']);
        }

        $token = $user->createToken('ShopsFlow-token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Logged in successfully',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'current_shop_id' => $user->current_shop_id,
                'current_shop' => $user->currentShop,
                'employee' => $user->employee,
                'shops' => $user->role === 'super_admin'
                    ? ($user->currentShop ? [$user->currentShop] : [])
                    : $user->shops,
            ],
        ]);
    }

    public function staffLogin(Request $request)
    {
        return $this->login($request);
    }

    public function publicOnboard(Request $request, ShopOnboardingService $onboardingService, \App\Services\PayUService $payUService)
    {
        $request->validate([
            'shop_name' => 'required|string|max:255',
            'shop_type' => 'nullable|string|max:50',
            'owner_name' => 'required|string|max:100',
            'email' => 'required|email',
            'password' => 'required|string|min:6',
            'phone' => 'nullable|string|max:30',
            'address' => 'nullable|string|max:255',
            'plan_id' => 'nullable',
            'plan_slug' => 'nullable|string',
            'checkout_mode' => 'nullable|string|in:trial,pay_now',
            'billing_cycle' => 'nullable|string|in:3_months,6_months,1_year',
            'payment_method' => 'nullable|string|in:upi,card,netbanking,payu',
            'payment_gateway' => 'nullable|string|in:payu,manual',
            'transaction_reference' => 'nullable|string|max:120',
            'frontend_origin' => 'nullable|string|max:255',
        ]);

        $payload = $request->all();
        if (($payload['payment_gateway'] ?? '') === 'payu' && ($payload['checkout_mode'] ?? '') === 'pay_now') {
            $creds = $payUService->getCredentials();
            if (!$creds['is_configured']) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'PayU gateway is not configured yet. Please start the 35-day free trial or configure PayU in Super Admin.',
                ], 422);
            }
            $origin = trim((string) ($payload['frontend_origin'] ?? $request->header('Origin', '')));
            if ($origin === '' || !preg_match('#^https?://[a-zA-Z0-9.-]+(:\d+)?$#', rtrim($origin, '/'))) {
                $origin = rtrim((string) (config('services.payu.frontend_url') ?: $request->getSchemeAndHttpHost()), '/');
            }
            $payload['frontend_origin'] = rtrim($origin, '/');
            $callbackUrl = rtrim($request->getSchemeAndHttpHost(), '/') . '/api/payments/payu/callback';
            try {
                $deferred = $payUService->initiateDeferredOnboarding($payload, $callbackUrl);
            } catch (\InvalidArgumentException $e) {
                return response()->json([
                    'status' => 'error',
                    'message' => $e->getMessage(),
                ], 422);
            }

            return response()->json([
                'status' => 'success',
                'deferred_onboarding' => true,
                'message' => 'Redirecting to PayU payment gateway. Your store will be created once payment succeeds.',
                'payment' => $deferred['payment'],
                'payu_checkout' => $deferred['payu_checkout'],
            ], 201);
        }

        $result = $onboardingService->onboard($payload);
        $user = $result['user'];
        $shop = $result['shop'];
        $payment = $result['payment'] ?? null;

        // Generate Sanctum access token for the newly registered shop owner
        $token = $user->createToken('ShopsFlow_auth_token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => "Shop '{$shop->name}' onboarded successfully!",
            'data' => $shop,
            'shop' => $shop,
            'subscription' => $result['subscription'] ?? $shop->subscription,
            'payment' => $payment,
            'payu_checkout' => null,
            'owner' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'current_shop_id' => $user->current_shop_id,
            ],
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'current_shop_id' => $user->current_shop_id,
                'current_shop' => $shop,
            ],
            'token' => $token,
            'initial_password' => $result['plain_password'],
        ], 201);
    }

    public function registerShop(Request $request, ShopOnboardingService $onboardingService, \App\Services\PayUService $payUService)
    {
        return $this->publicOnboard($request, $onboardingService, $payUService);
    }

    public function me(Request $request)
    {
        $user = $request->user()->load(['currentShop', 'employee', 'shops']);

        return response()->json([
            'status' => 'success',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'phone' => $user->phone,
                'avatar_url' => $user->avatar_url,
                'current_shop_id' => $user->current_shop_id,
                'current_shop' => $user->currentShop,
                'employee' => $user->employee,
                'shops' => $user->role === 'super_admin'
                    ? ($user->currentShop ? [$user->currentShop] : [])
                    : $user->shops,
            ],
        ]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        if ($user && $user->employee) {
            $user->employee->update(['status' => 'offline']);
        }
        $user->currentAccessToken()->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Logged out successfully',
        ]);
    }

    public function switchShop(Request $request)
    {
        $request->validate([
            'shop_id' => 'required|exists:shops,id',
        ]);

        $user = $request->user();

        // Enforce that non-super-admins can only switch to their authorized shops
        if ($user->role !== 'super_admin') {
            $hasAccess = $user->shops()->where('shops.id', $request->shop_id)->exists();
            if (!$hasAccess && $user->current_shop_id != $request->shop_id) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Unauthorized. You do not have access to manage this store.',
                ], 403);
            }
        }

        $user->current_shop_id = $request->shop_id;
        $user->save();
        $user->load('currentShop');

        return response()->json([
            'status' => 'success',
            'message' => 'Shop switched successfully',
            'current_shop' => $user->currentShop,
        ]);
    }
}
