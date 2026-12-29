<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Shop;
use App\Services\PayUService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PayUController extends Controller
{
    public function __construct(protected PayUService $payUService)
    {
    }

    protected function getAdminShopId(Request $request)
    {
        $user = $request->user();
        return $user->current_shop_id ?: Shop::first()?->id;
    }

    protected function ensureSuperAdmin(Request $request): void
    {
        if (!$request->user() || $request->user()->role !== 'super_admin') {
            abort(403, 'Unauthorized. Super Admin access required.');
        }
    }

    protected function resolveFrontendOrigin(Request $request, ?string $explicitOrigin = null): string
    {
        $candidate = trim((string) ($explicitOrigin ?: $request->header('Origin', '')));
        if ($candidate !== '' && preg_match('#^https?://[a-zA-Z0-9.-]+(:\d+)?$#', rtrim($candidate, '/'))) {
            return rtrim($candidate, '/');
        }

        $configured = trim((string) config('services.payu.frontend_url', ''));
        if ($configured !== '') {
            return rtrim($configured, '/');
        }

        return rtrim($request->getSchemeAndHttpHost(), '/');
    }

    /**
     * Public safe check: whether PayU is configured & current mode ('test' | 'live').
     */
    public function publicConfig()
    {
        $creds = $this->payUService->getCredentials();

        return response()->json([
            'status' => 'success',
            'data' => [
                'is_configured' => $creds['is_configured'],
                'mode' => $creds['mode'],
            ],
        ]);
    }

    /**
     * Authenticated Store Admin: Initiate PayU Hosted Checkout for 3M / 6M / 1Y plan.
     */
    public function initiateSubscriptionCheckout(Request $request)
    {
        $creds = $this->payUService->getCredentials();
        if (!$creds['is_configured']) {
            return response()->json([
                'status' => 'error',
                'message' => 'PayU gateway is not configured yet. Please add your PayU Merchant Key & Salt in Super Admin -> PayU Gateway or server .env.',
            ], 422);
        }

        $validated = $request->validate([
            'plan_id' => 'nullable|integer|exists:plans,id',
            'plan_slug' => 'nullable|string|exists:plans,slug',
            'billing_cycle' => 'required|string|in:3_months,6_months,1_year',
            'payment_method' => 'nullable|string|in:upi,card,netbanking,payu',
            'frontend_origin' => 'nullable|string|max:255',
        ], [
            'billing_cycle.in' => 'Only 3 Months, 6 Months, or 1 Year plans are allowed at checkout.',
        ]);

        $shopId = $this->getAdminShopId($request);
        $shop = Shop::with('subscription')->findOrFail($shopId);

        $plan = null;
        if (!empty($validated['plan_id'])) {
            $plan = Plan::find($validated['plan_id']);
        } elseif (!empty($validated['plan_slug'])) {
            $plan = Plan::where('slug', $validated['plan_slug'])->first();
        }
        if (!$plan) {
            return response()->json([
                'status' => 'error',
                'message' => 'Please select a valid subscription plan.',
            ], 422);
        }

        $cycle = $validated['billing_cycle'];
        $months = Plan::getCycleMonths($cycle);
        $amount = $plan->getCycleAmount($cycle);
        $txnid = 'SFPU' . strtoupper(Str::random(12));
        $frontendOrigin = $this->resolveFrontendOrigin($request, $validated['frontend_origin'] ?? null);
        $callbackUrl = rtrim($request->getSchemeAndHttpHost(), '/') . '/api/payments/payu/callback';

        $payment = Payment::create([
            'shop_id' => $shop->id,
            'plan_id' => $plan->id,
            'amount' => $amount,
            'currency' => 'INR',
            'status' => 'pending',
            'payment_method' => $validated['payment_method'] ?? 'payu',
            'payment_gateway' => 'payu',
            'billing_cycle' => $cycle,
            'duration_months' => $months,
            'transaction_reference' => $txnid,
            'notes' => "{$plan->name} Plan - " . Plan::getCycleLabel($cycle) . ' (PayU)',
            'gateway_payload' => [
                'frontend_origin' => $frontendOrigin,
                'initiated_by_user_id' => $request->user()->id,
                'payu_mode' => $creds['mode'],
            ],
        ]);

        $user = $request->user();
        $session = $this->payUService->buildCheckoutSession(
            $payment,
            $shop,
            $plan,
            $user->name ?: $shop->name,
            $user->email ?: ($shop->email ?: 'owner@shopsflow.in'),
            $user->phone ?: ($shop->phone ?: '9999999999'),
            $callbackUrl
        );

        return response()->json([
            'status' => 'success',
            'message' => 'PayU checkout session initialized.',
            'data' => array_merge($session, [
                'payment' => $payment->load('plan:id,name,slug'),
            ]),
        ], 201);
    }

    /**
     * Public PayU callback (surl / furl browser POST or PayU S2S webhook).
     * Verifies PayU SHA-512 reverse hash strictly before activating subscription.
     */
    public function handleCallback(Request $request)
    {
        $postData = $request->all();
        $txnid = trim((string) ($postData['txnid'] ?? ''));
        $payuStatus = strtolower(trim((string) ($postData['status'] ?? 'failed')));

        $defaultOrigin = $this->resolveFrontendOrigin($request);
        if ($txnid === '') {
            return $this->callbackResponse($request, $defaultOrigin, '', 'failed', 'Missing PayU transaction reference.');
        }

        $payment = Payment::where('transaction_reference', $txnid)->first();
        if (!$payment) {
            return $this->callbackResponse($request, $defaultOrigin, $txnid, 'failed', 'Payment record not found.');
        }

        $frontendOrigin = trim((string) ($payment->gateway_payload['frontend_origin'] ?? '')) ?: $defaultOrigin;
        $creds = $this->payUService->getCredentials();

        if (!$this->payUService->verifyResponseHash($postData, $creds['salt'])) {
            Log::warning('PayU callback signature verification failed', ['txnid' => $txnid]);
            if ($payment->status === 'pending') {
                $payment->update([
                    'status' => 'failed',
                    'failure_reason' => 'Invalid PayU checksum signature.',
                ]);
            }
            return $this->callbackResponse($request, $frontendOrigin, $txnid, 'failed', 'Invalid PayU checksum signature.');
        }

        $postedAmount = (float) ($postData['amount'] ?? 0);
        if (abs($postedAmount - (float) $payment->amount) > 0.05) {
            Log::warning('PayU callback amount mismatch', [
                'txnid' => $txnid,
                'expected' => $payment->amount,
                'received' => $postedAmount,
            ]);
            if ($payment->status === 'pending') {
                $payment->update([
                    'status' => 'failed',
                    'failure_reason' => 'Payment amount mismatch.',
                ]);
            }
            return $this->callbackResponse($request, $frontendOrigin, $txnid, 'failed', 'Payment amount mismatch.');
        }

        if ($payuStatus === 'success') {
            $this->payUService->markPaymentCompletedAndActivate($payment, $postData);
            return $this->callbackResponse($request, $frontendOrigin, $txnid, 'success', 'Payment verified and subscription activated.');
        }

        $reason = $postData['error_Message']
            ?? $postData['field9']
            ?? $postData['unmappedstatus']
            ?? "Payment {$payuStatus}";

        if ($payment->status !== 'completed') {
            $payload = is_array($payment->gateway_payload) ? $payment->gateway_payload : [];
            $payload['gateway_response'] = $postData;

            $payment->update([
                'status' => 'failed',
                'gateway_payment_id' => $postData['mihpayid'] ?? $payment->gateway_payment_id,
                'failure_reason' => Str::limit((string) $reason, 240),
                'gateway_payload' => $payload,
            ]);
        }

        return $this->callbackResponse($request, $frontendOrigin, $txnid, 'failed', (string) $reason);
    }

    protected function callbackResponse(
        Request $request,
        string $frontendOrigin,
        string $txnid,
        string $outcome,
        string $message
    ) {
        if ($request->expectsJson() || $request->isMethod('GET') && $request->query('format') === 'json') {
            return response()->json([
                'status' => $outcome === 'success' ? 'success' : 'error',
                'message' => $message,
                'txnid' => $txnid,
            ], $outcome === 'success' ? 200 : 400);
        }

        $query = http_build_query(array_filter([
            'txnid' => $txnid,
            'status' => $outcome,
            'message' => $outcome === 'failed' ? $message : null,
        ]));

        return redirect()->away(rtrim($frontendOrigin, '/') . '/payment/payu/status?' . $query);
    }

    /**
     * Public safe transaction status lookup used by PayUStatusPage.
     */
    public function getPaymentStatus(string $txnid)
    {
        $payment = Payment::with(['plan:id,name,slug', 'shop:id,name,slug,subscription_id', 'shop.subscription'])
            ->where('transaction_reference', $txnid)
            ->first();

        if (!$payment) {
            return response()->json([
                'status' => 'error',
                'message' => 'Transaction reference not found.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'txnid' => $payment->transaction_reference,
                'status' => $payment->status,
                'amount' => $payment->amount,
                'currency' => $payment->currency,
                'billing_cycle' => $payment->billing_cycle,
                'duration_months' => $payment->duration_months,
                'payment_method' => $payment->payment_method,
                'payment_gateway' => $payment->payment_gateway,
                'gateway_payment_id' => $payment->gateway_payment_id,
                'bank_ref_num' => $payment->bank_ref_num,
                'failure_reason' => $payment->failure_reason,
                'plan_name' => $payment->plan?->name,
                'shop_name' => $payment->shop?->name ?: ($payment->gateway_payload['onboarding_data']['shop_name'] ?? null),
                'shop_slug' => $payment->shop?->slug,
                'deferred_onboarding' => !empty($payment->gateway_payload['is_deferred_onboarding']),
                'subscription_status' => $payment->shop?->subscription?->status,
                'subscription_ends_at' => $payment->shop?->subscription?->ends_at,
                'created_at' => $payment->created_at,
            ],
        ]);
    }

    /**
     * Authenticated Store Admin: Verify a pending PayU transaction via PayU S2S verify_payment API.
     */
    public function verifyPendingTransaction(Request $request, string $txnid)
    {
        $shopId = $this->getAdminShopId($request);
        $payment = Payment::where('shop_id', $shopId)
            ->where('transaction_reference', $txnid)
            ->firstOrFail();

        if ($payment->status === 'completed') {
            $shop = Shop::with('subscription.plan')->find($shopId);
            return response()->json([
                'status' => 'success',
                'message' => 'Payment is already verified and completed.',
                'data' => [
                    'payment' => $payment->load('plan:id,name,slug'),
                    'subscription' => $shop?->subscription,
                ],
            ]);
        }

        $verification = $this->payUService->verifyTransactionWithPayU($txnid);
        if (!$verification['ok']) {
            return response()->json([
                'status' => 'error',
                'message' => $verification['message'] ?? 'Unable to verify payment with PayU.',
            ], 422);
        }

        $details = $verification['details'] ?? [];
        if (($verification['status'] ?? '') === 'success') {
            $result = $this->payUService->markPaymentCompletedAndActivate($payment, $details);
            return response()->json([
                'status' => 'success',
                'message' => 'PayU payment verified and subscription activated!',
                'data' => $result,
            ]);
        }

        $reason = $details['error_Message'] ?? $details['field9'] ?? ('PayU status: ' . ($verification['status'] ?? 'pending'));
        if (in_array($verification['status'] ?? '', ['failure', 'bounced', 'dropped', 'cancelled'], true)) {
            $payment->update([
                'status' => 'failed',
                'failure_reason' => Str::limit((string) $reason, 240),
            ]);
        }

        return response()->json([
            'status' => 'error',
            'message' => $reason,
            'data' => ['payment' => $payment->fresh('plan:id,name,slug')],
        ], 422);
    }

    /**
     * Super Admin: Inspect PayU gateway status (never returns raw Salt secret).
     */
    public function getGatewayConfig(Request $request)
    {
        $this->ensureSuperAdmin($request);
        $creds = $this->payUService->getCredentials();
        $salt = $creds['salt'];
        $maskedSalt = $salt !== ''
            ? str_repeat('*', max(4, strlen($salt) - 4)) . substr($salt, -4)
            : '';

        return response()->json([
            'status' => 'success',
            'data' => [
                'is_configured' => $creds['is_configured'],
                'mode' => $creds['mode'],
                'source' => $creds['source'],
                'merchant_key' => $creds['key'],
                'has_salt' => $salt !== '',
                'masked_salt' => $maskedSalt,
                'payment_url' => $creds['payment_url'],
                'callback_url' => rtrim($request->getSchemeAndHttpHost(), '/') . '/api/payments/payu/callback',
            ],
        ]);
    }

    /**
     * Super Admin: Save PayU Merchant Key, Merchant Salt & Mode ('test' | 'live').
     */
    public function updateGatewayConfig(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $validated = $request->validate([
            'merchant_key' => 'required|string|max:120',
            'merchant_salt' => 'nullable|string|max:255',
            'mode' => 'required|string|in:test,live',
        ]);

        $existing = $this->payUService->getCredentials();
        if (empty($validated['merchant_salt']) && !$existing['is_configured'] && $existing['salt'] === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Merchant Salt is required when setting up PayU for the first time.',
            ], 422);
        }

        $updated = $this->payUService->saveCredentials(
            $validated['merchant_key'],
            $validated['merchant_salt'] ?? null,
            $validated['mode']
        );

        $salt = $updated['salt'];
        $maskedSalt = $salt !== ''
            ? str_repeat('*', max(4, strlen($salt) - 4)) . substr($salt, -4)
            : '';

        return response()->json([
            'status' => 'success',
            'message' => 'PayU gateway credentials saved (' . strtoupper($updated['mode']) . ' mode).',
            'data' => [
                'is_configured' => $updated['is_configured'],
                'mode' => $updated['mode'],
                'source' => $updated['source'],
                'merchant_key' => $updated['key'],
                'has_salt' => $salt !== '',
                'masked_salt' => $maskedSalt,
                'payment_url' => $updated['payment_url'],
                'callback_url' => rtrim($request->getSchemeAndHttpHost(), '/') . '/api/payments/payu/callback',
            ],
        ]);
    }

    /**
     * Super Admin: Test PayU credentials directly against PayU verify_payment API.
     */
    public function testGatewayConfig(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $validated = $request->validate([
            'merchant_key' => 'nullable|string|max:120',
            'merchant_salt' => 'nullable|string|max:255',
            'mode' => 'nullable|string|in:test,live',
        ]);

        $res = $this->payUService->testCredentials(
            $validated['merchant_key'] ?? null,
            $validated['merchant_salt'] ?? null,
            $validated['mode'] ?? null
        );

        return response()->json([
            'status' => $res['ok'] ? 'success' : 'error',
            'message' => $res['message'],
            'data' => $res,
        ], $res['ok'] ? 200 : 422);
    }
}
