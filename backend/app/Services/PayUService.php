<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\Shop;
use App\Models\Subscription;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class PayUService
{
    public const TEST_PAYMENT_URL = 'https://test.payu.in/_payment';
    public const LIVE_PAYMENT_URL = 'https://secure.payu.in/_payment';
    public const TEST_VERIFY_URL = 'https://test.payu.in/merchant/postservice?form=2';
    public const LIVE_VERIFY_URL = 'https://info.payu.in/merchant/postservice?form=2';

    /**
     * Resolve PayU credentials: DB platform settings override .env config if set.
     */
    public function getCredentials(): array
    {
        $dbSettings = Setting::whereNull('shop_id')
            ->where('group', 'payu')
            ->pluck('value', 'key');

        $dbKey = trim((string) ($dbSettings['payu_merchant_key'] ?? ''));
        $dbSaltRaw = (string) ($dbSettings['payu_merchant_salt'] ?? '');
        $dbSalt = '';
        if ($dbSaltRaw !== '') {
            try {
                $dbSalt = trim(Crypt::decryptString($dbSaltRaw));
            } catch (DecryptException $e) {
                $dbSalt = trim($dbSaltRaw);
            }
        }
        $dbMode = trim((string) ($dbSettings['payu_mode'] ?? ''));

        $envKey = trim((string) config('services.payu.key', ''));
        $envSalt = trim((string) config('services.payu.salt', ''));
        $envMode = trim((string) config('services.payu.mode', 'test'));

        $hasDbCreds = ($dbKey !== '' && $dbSalt !== '');
        $key = $hasDbCreds ? $dbKey : ($dbKey !== '' ? $dbKey : $envKey);
        $salt = $hasDbCreds ? $dbSalt : ($dbSalt !== '' ? $dbSalt : $envSalt);
        $modeRaw = strtolower($dbMode !== '' ? $dbMode : $envMode);
        $mode = in_array($modeRaw, ['live', 'production', 'prod'], true) ? 'live' : 'test';

        $source = 'unconfigured';
        if ($key !== '' && $salt !== '') {
            $source = $hasDbCreds ? 'database' : 'env';
        }

        return [
            'key' => $key,
            'salt' => $salt,
            'mode' => $mode,
            'source' => $source,
            'is_configured' => ($key !== '' && $salt !== ''),
            'payment_url' => $mode === 'live' ? self::LIVE_PAYMENT_URL : self::TEST_PAYMENT_URL,
            'verify_url' => $mode === 'live' ? self::LIVE_VERIFY_URL : self::TEST_VERIFY_URL,
        ];
    }

    /**
     * Save global PayU credentials in the settings table (encrypted salt).
     */
    public function saveCredentials(string $merchantKey, ?string $merchantSalt, string $mode = 'test'): array
    {
        $normalizedMode = in_array(strtolower($mode), ['live', 'production', 'prod'], true) ? 'live' : 'test';

        Setting::updateOrCreate(
            ['shop_id' => null, 'key' => 'payu_merchant_key'],
            ['value' => trim($merchantKey), 'group' => 'payu']
        );

        Setting::updateOrCreate(
            ['shop_id' => null, 'key' => 'payu_mode'],
            ['value' => $normalizedMode, 'group' => 'payu']
        );

        if ($merchantSalt !== null && trim($merchantSalt) !== '') {
            Setting::updateOrCreate(
                ['shop_id' => null, 'key' => 'payu_merchant_salt'],
                ['value' => Crypt::encryptString(trim($merchantSalt)), 'group' => 'payu']
            );
        }

        return $this->getCredentials();
    }

    /**
     * Sanitize PayU string fields (avoid pipe separators or multiline breaks).
     */
    public function cleanField(?string $value, string $fallback = ''): string
    {
        $cleaned = preg_replace('/[\r\n|]+/', ' ', trim((string) $value));
        $cleaned = trim((string) $cleaned);
        return $cleaned !== '' ? $cleaned : $fallback;
    }

    /**
     * Generate PayU SHA-512 forward hash:
     * sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||salt)
     */
    public function generateRequestHash(array $params, string $salt): string
    {
        $parts = [
            $params['key'] ?? '',
            $params['txnid'] ?? '',
            $params['amount'] ?? '',
            $params['productinfo'] ?? '',
            $params['firstname'] ?? '',
            $params['email'] ?? '',
            $params['udf1'] ?? '',
            $params['udf2'] ?? '',
            $params['udf3'] ?? '',
            $params['udf4'] ?? '',
            $params['udf5'] ?? '',
            '', '', '', '', '', // udf6 .. udf10
            $salt,
        ];

        return strtolower(hash('sha512', implode('|', $parts)));
    }

    /**
     * Verify PayU SHA-512 reverse hash returned on surl / furl / webhook.
     */
    public function verifyResponseHash(array $postData, string $salt): bool
    {
        $postedHash = strtolower((string) ($postData['hash'] ?? ''));
        if ($postedHash === '' || $salt === '') {
            return false;
        }

        $reverseParts = [];
        $additionalCharges = trim((string) ($postData['additionalCharges'] ?? ''));
        if ($additionalCharges !== '') {
            $reverseParts[] = $additionalCharges;
        }

        array_push(
            $reverseParts,
            $salt,
            (string) ($postData['status'] ?? ''),
            '', '', '', '', '', // udf10 .. udf6
            (string) ($postData['udf5'] ?? ''),
            (string) ($postData['udf4'] ?? ''),
            (string) ($postData['udf3'] ?? ''),
            (string) ($postData['udf2'] ?? ''),
            (string) ($postData['udf1'] ?? ''),
            (string) ($postData['email'] ?? ''),
            (string) ($postData['firstname'] ?? ''),
            (string) ($postData['productinfo'] ?? ''),
            (string) ($postData['amount'] ?? ''),
            (string) ($postData['txnid'] ?? ''),
            (string) ($postData['key'] ?? '')
        );

        $expectedHash = strtolower(hash('sha512', implode('|', $reverseParts)));

        return hash_equals($expectedHash, $postedHash);
    }

    /**
     * Build signed PayU Hosted Checkout form parameters for a Payment row.
     */
    public function buildCheckoutSession(
        Payment $payment,
        ?Shop $shop,
        Plan $plan,
        string $customerName,
        string $customerEmail,
        string $customerPhone,
        string $callbackUrl
    ): array {
        $creds = $this->getCredentials();
        if (!$creds['is_configured']) {
            throw new \RuntimeException('PayU Merchant Key and Salt are not configured.');
        }

        $amountFormatted = number_format((float) $payment->amount, 2, '.', '');
        $cycleLabel = Plan::getCycleLabel($payment->billing_cycle ?: '3_months');
        $productInfo = $this->cleanField("ShopsFlow {$plan->name} - {$cycleLabel}", 'ShopsFlow Subscription');
        $firstName = $this->cleanField($customerName, 'Shop Owner');
        $email = $this->cleanField($customerEmail, 'owner@shopsflow.in');
        $phoneDigits = preg_replace('/\D+/', '', (string) $customerPhone);
        $phone = strlen($phoneDigits) >= 10 ? substr($phoneDigits, -10) : '9999999999';

        $params = [
            'key' => $creds['key'],
            'txnid' => $payment->transaction_reference,
            'amount' => $amountFormatted,
            'productinfo' => $productInfo,
            'firstname' => $firstName,
            'email' => $email,
            'phone' => $phone,
            'surl' => $callbackUrl,
            'furl' => $callbackUrl,
            'udf1' => (string) ($shop?->id ?? ''),
            'udf2' => (string) $plan->id,
            'udf3' => (string) ($payment->billing_cycle ?: '3_months'),
            'udf4' => (string) $payment->id,
            'udf5' => 'ShopsFlow_saas',
        ];

        $params['hash'] = $this->generateRequestHash($params, $creds['salt']);

        return [
            'gateway' => 'payu',
            'mode' => $creds['mode'],
            'payment_url' => $creds['payment_url'],
            'params' => $params,
        ];
    }

    /**
     * Create a pending PayU payment for deferred onboarding.
     * The Shop, User, and Subscription are NOT created until PayU confirms payment success.
     */
    public function initiateDeferredOnboarding(array $data, string $callbackUrl): array
    {
        $creds = $this->getCredentials();
        if (!$creds['is_configured']) {
            throw new \RuntimeException('PayU Merchant Key and Salt are not configured.');
        }

        $plan = null;
        if (!empty($data['plan_id'])) {
            $plan = Plan::find($data['plan_id']);
        }
        if (!$plan && !empty($data['plan_slug'])) {
            $plan = Plan::where('slug', $data['plan_slug'])->first();
        }
        if (!$plan) {
            $plan = Plan::where('slug', 'growth')->first() ?? Plan::firstOrFail();
        }

        $billingCycle = in_array($data['billing_cycle'] ?? '', Plan::VALID_CYCLES, true)
            ? $data['billing_cycle']
            : '3_months';
        $months = Plan::getCycleMonths($billingCycle);
        $originalAmount = (float) $plan->getCycleAmount($billingCycle);
        $amount = $originalAmount;
        $couponMeta = null;

        if (!empty($data['coupon_code'])) {
            $couponCode = strtoupper(trim((string) $data['coupon_code']));
            $coupon = Coupon::where('code', $couponCode)->first();
            if (!$coupon) {
                throw new \InvalidArgumentException("Invalid coupon code '{$couponCode}'.");
            }
            $eval = $coupon->evaluate($originalAmount, $plan->slug, $billingCycle);
            if (!$eval['valid']) {
                throw new \InvalidArgumentException($eval['message']);
            }
            $amount = $eval['final_amount'];
            $couponMeta = [
                'coupon_id' => $coupon->id,
                'coupon_code' => $coupon->code,
                'original_amount' => $eval['original_amount'],
                'discount_amount' => $eval['discount_amount'],
            ];
        }

        $txRef = 'SFPU' . strtoupper(\Illuminate\Support\Str::random(12));

        $shopName = trim((string) ($data['shop_name'] ?? $data['name'] ?? 'My Retail Store'));
        $ownerName = trim((string) ($data['owner_name'] ?? ($shopName . ' Admin')));
        $email = trim((string) ($data['email'] ?? 'owner@shopsflow.in'));
        $phone = trim((string) ($data['phone'] ?? '9999999999'));
        $rawPassword = (string) ($data['password'] ?? 'password123');

        $onboardingData = [
            'shop_name' => $shopName,
            'name' => $shopName,
            'shop_type' => $data['shop_type'] ?? 'electronics',
            'email' => $email,
            'owner_name' => $ownerName,
            'password_encrypted' => Crypt::encryptString($rawPassword),
            'phone' => $phone,
            'address' => $data['address'] ?? null,
            'plan_id' => $plan->id,
            'plan_slug' => $plan->slug,
            'checkout_mode' => 'pay_now',
            'billing_cycle' => $billingCycle,
            'payment_method' => $data['payment_method'] ?? 'payu',
            'payment_gateway' => 'manual',
            'skip_payment_record' => true,
        ];

        $payment = Payment::create([
            'shop_id' => null,
            'plan_id' => $plan->id,
            'amount' => $amount,
            'currency' => 'INR',
            'status' => 'pending',
            'payment_method' => $data['payment_method'] ?? 'payu',
            'payment_gateway' => 'payu',
            'billing_cycle' => $billingCycle,
            'duration_months' => $months,
            'transaction_reference' => $txRef,
            'notes' => "{$plan->name} Plan - " . Plan::getCycleLabel($billingCycle) . " (PayU Onboarding: {$shopName})",
            'gateway_payload' => array_filter([
                'frontend_origin' => $data['frontend_origin'] ?? null,
                'payu_mode' => $creds['mode'],
                'is_deferred_onboarding' => true,
                'onboarding_data' => $onboardingData,
                'coupon' => $couponMeta,
            ], fn ($v) => $v !== null),
        ]);

        $checkout = $this->buildCheckoutSession(
            $payment,
            null,
            $plan,
            $ownerName ?: $shopName,
            $email,
            $phone,
            $callbackUrl
        );

        return [
            'payment' => $payment,
            'payu_checkout' => $checkout,
        ];
    }

    /**
     * Call PayU S2S verify_payment API to double-check a transaction's real status.
     */
    public function verifyTransactionWithPayU(string $txnid): array
    {
        $creds = $this->getCredentials();
        if (!$creds['is_configured']) {
            return ['ok' => false, 'message' => 'PayU is not configured.'];
        }

        $command = 'verify_payment';
        $hashString = implode('|', [$creds['key'], $command, $txnid, $creds['salt']]);
        $hash = strtolower(hash('sha512', $hashString));

        $response = Http::asForm()->timeout(15)->post($creds['verify_url'], [
            'key' => $creds['key'],
            'command' => $command,
            'var1' => $txnid,
            'hash' => $hash,
        ]);

        if (!$response->successful()) {
            return [
                'ok' => false,
                'message' => 'PayU verification request failed with HTTP ' . $response->status(),
            ];
        }

        $json = $response->json();
        $txDetails = $json['transaction_details'][$txnid] ?? null;
        if (!is_array($txDetails)) {
            return [
                'ok' => false,
                'message' => $json['msg'] ?? 'Transaction record not returned by PayU.',
                'raw' => $json,
            ];
        }

        return [
            'ok' => true,
            'status' => strtolower((string) ($txDetails['status'] ?? '')),
            'details' => $txDetails,
        ];
    }

    /**
     * Test Merchant Key, Salt & Mode directly against PayU postservice verify_payment.
     * Distinguishes valid credentials ("Transaction Not Found") from mismatched Key/Salt ("Invalid Hash.").
     */
    public function testCredentials(?string $merchantKey = null, ?string $merchantSalt = null, ?string $mode = null): array
    {
        $saved = $this->getCredentials();
        $key = trim((string) ($merchantKey ?: $saved['key']));
        $salt = trim((string) ($merchantSalt ?: $saved['salt']));
        $targetMode = in_array(strtolower((string) ($mode ?: $saved['mode'])), ['live', 'production', 'prod'], true)
            ? 'live'
            : 'test';

        if ($key === '' || $salt === '') {
            return [
                'ok' => false,
                'reason' => 'missing_credentials',
                'message' => 'Merchant Key and Merchant Salt are required.',
            ];
        }

        $probe = function (string $m) use ($key, $salt) {
            $url = $m === 'live' ? self::LIVE_VERIFY_URL : self::TEST_VERIFY_URL;
            $var1 = 'PAYUVERIFYCHECK1';
            $hash = strtolower(hash('sha512', implode('|', [$key, 'verify_payment', $var1, $salt])));
            $resp = Http::asForm()->timeout(12)->post($url, [
                'key' => $key,
                'command' => 'verify_payment',
                'var1' => $var1,
                'hash' => $hash,
            ]);
            $json = $resp->json() ?: [];
            $msg = (string) ($json['msg'] ?? '');
            $isHashInvalid = stripos($msg, 'invalid hash') !== false || stripos($msg, 'invalid key') !== false;
            $validAuth = $resp->successful() && is_array($json) && !$isHashInvalid && array_key_exists('status', $json);

            return [
                'http_status' => $resp->status(),
                'valid' => $validAuth,
                'msg' => $msg !== '' ? $msg : ('HTTP ' . $resp->status()),
                'raw' => $json,
            ];
        };

        $primary = $probe($targetMode);
        if ($primary['valid']) {
            return [
                'ok' => true,
                'mode' => $targetMode,
                'message' => 'PayU credentials verified in ' . strtoupper($targetMode) . ' mode (' . $primary['msg'] . ').',
            ];
        }

        // Check opposite mode to detect Test vs Live mismatch
        $otherMode = $targetMode === 'live' ? 'test' : 'live';
        $secondary = $probe($otherMode);
        if ($secondary['valid']) {
            return [
                'ok' => false,
                'suggested_mode' => $otherMode,
                'reason' => 'wrong_mode',
                'message' => 'These PayU credentials are valid for ' . strtoupper($otherMode) . ' mode, not ' . strtoupper($targetMode) . ' mode. Please switch Gateway Environment to ' . strtoupper($otherMode) . '.',
            ];
        }

        return [
            'ok' => false,
            'reason' => 'invalid_credentials',
            'payu_msg' => $primary['msg'],
            'message' => 'PayU rejected these credentials ("' . $primary['msg'] . '"). Ensure you copied the matching Merchant Key & Salt 32-bit (v1) from the same Test/Live toggle in PayU Dashboard (not Client Secret or Salt 256-bit), and check if your new PayU Live account KYC is activated.',
        ];
    }

    /**
     * Idempotently mark a Payment completed and activate/extend the Shop's Subscription.
     */
    public function markPaymentCompletedAndActivate(Payment $payment, array $gatewayData = []): array
    {
        return DB::transaction(function () use ($payment, $gatewayData) {
            /** @var Payment $locked */
            $locked = Payment::lockForUpdate()->findOrFail($payment->id);
            $payload = is_array($locked->gateway_payload) ? $locked->gateway_payload : [];

            // Deferred onboarding: create the Shop, User & active Subscription ONLY after PayU confirms success
            if (empty($locked->shop_id) && !empty($payload['is_deferred_onboarding']) && !empty($payload['onboarding_data'])) {
                $onboardData = $payload['onboarding_data'];
                if (!empty($onboardData['password_encrypted'])) {
                    try {
                        $onboardData['password'] = Crypt::decryptString($onboardData['password_encrypted']);
                    } catch (DecryptException $e) {
                        $onboardData['password'] = 'password123';
                    }
                    unset($onboardData['password_encrypted']);
                }
                $onboardData['skip_payment_record'] = true;
                $onboardData['checkout_mode'] = 'pay_now';
                $onboardData['payment_gateway'] = 'manual';

                $onboardResult = app(ShopOnboardingService::class)->onboard($onboardData);
                $shop = $onboardResult['shop'];
                $subscription = $onboardResult['subscription'] ?? $shop->subscription;

                // Scrub sensitive onboarding payload once shop is created
                unset($payload['onboarding_data']['password_encrypted']);
                $payload['gateway_response'] = $gatewayData;
                $payload['onboarded_shop_id'] = $shop->id;
                if (!empty($gatewayData['mode'])) {
                    $payload['payu_payment_mode'] = $gatewayData['mode'];
                }

                $locked->update([
                    'shop_id' => $shop->id,
                    'status' => 'completed',
                    'payment_gateway' => 'payu',
                    'payment_method' => strtolower((string) ($gatewayData['mode'] ?? $locked->payment_method ?: 'payu')),
                    'gateway_payment_id' => $gatewayData['mihpayid'] ?? $locked->gateway_payment_id,
                    'bank_ref_num' => $gatewayData['bank_ref_num'] ?? $locked->bank_ref_num,
                    'failure_reason' => null,
                    'gateway_payload' => $payload,
                ]);

                // Atomically increment coupon usage ONLY after confirmed payment success
                if (!empty($payload['coupon']['coupon_id'])) {
                    Coupon::where('id', (int) $payload['coupon']['coupon_id'])->increment('used_count');
                }

                return [
                    'payment' => $locked->fresh('plan'),
                    'subscription' => $subscription?->load('plan'),
                    'shop' => $shop,
                    'already_processed' => false,
                ];
            }

            $shop = Shop::with('subscription')->findOrFail($locked->shop_id);
            $plan = Plan::findOrFail($locked->plan_id);

            $alreadyCompleted = ($locked->status === 'completed');

            $payload['gateway_response'] = $gatewayData;
            if (!empty($gatewayData['mode'])) {
                $payload['payu_payment_mode'] = $gatewayData['mode'];
            }

            $locked->update([
                'status' => 'completed',
                'payment_gateway' => 'payu',
                'payment_method' => strtolower((string) ($gatewayData['mode'] ?? $locked->payment_method ?: 'payu')),
                'gateway_payment_id' => $gatewayData['mihpayid'] ?? $locked->gateway_payment_id,
                'bank_ref_num' => $gatewayData['bank_ref_num'] ?? $locked->bank_ref_num,
                'failure_reason' => null,
                'gateway_payload' => $payload,
            ]);

            if ($alreadyCompleted && $shop->subscription && $shop->subscription->status === 'active') {
                return [
                    'payment' => $locked->fresh('plan'),
                    'subscription' => $shop->subscription->fresh('plan'),
                    'already_processed' => true,
                ];
            }

            $cycle = in_array($locked->billing_cycle, Plan::VALID_CYCLES, true)
                ? $locked->billing_cycle
                : '3_months';
            $months = (int) ($locked->duration_months ?: Plan::getCycleMonths($cycle));

            $existingSub = $shop->subscription;
            $baseStart = now();
            if (
                $existingSub &&
                $existingSub->status === 'active' &&
                $existingSub->plan_id === $plan->id &&
                $existingSub->ends_at &&
                $existingSub->ends_at->isFuture()
            ) {
                $endsAt = $existingSub->ends_at->copy()->addMonths($months);
                $startsAt = $existingSub->starts_at ?: $baseStart;
            } else {
                $startsAt = $baseStart;
                $endsAt = $baseStart->copy()->addMonths($months);
            }

            if ($existingSub) {
                $existingSub->update([
                    'plan_id' => $plan->id,
                    'status' => 'active',
                    'billing_cycle' => $cycle,
                    'amount_paid' => (float) $locked->amount,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'trial_ends_at' => null,
                ]);
                $subscription = $existingSub->fresh('plan');
            } else {
                $subscription = Subscription::create([
                    'plan_id' => $plan->id,
                    'status' => 'active',
                    'billing_cycle' => $cycle,
                    'amount_paid' => (float) $locked->amount,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'trial_ends_at' => null,
                ]);
                $shop->subscription_id = $subscription->id;
                $shop->save();
                $subscription->load('plan');
            }

            return [
                'payment' => $locked->fresh('plan'),
                'subscription' => $subscription,
                'already_processed' => false,
            ];
        });
    }
}
