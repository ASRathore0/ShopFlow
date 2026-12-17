<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Shop;
use App\Models\Subscription;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SubscriptionController extends Controller
{
    protected function getAdminShopId(Request $request)
    {
        $user = $request->user();
        return $user->current_shop_id ?: Shop::first()?->id;
    }

    public function publicPlans()
    {
        $plans = Plan::where('is_active', true)->orderBy('price', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'data' => $plans,
        ]);
    }

    public function getShopSubscription(Request $request)
    {
        $shopId = $this->getAdminShopId($request);
        $shop = Shop::with('subscription.plan')->findOrFail($shopId);
        $sub = $shop->subscription;

        $now = now();
        $isTrial = $sub && $sub->status === 'trialing';
        $trialEndsAt = $sub?->trial_ends_at;
        $endsAt = $sub?->ends_at;

        $daysRemaining = 0;
        if ($isTrial && $trialEndsAt) {
            $daysRemaining = max(0, (int) $now->diffInDays($trialEndsAt, false));
        } elseif ($endsAt) {
            $daysRemaining = max(0, (int) $now->diffInDays($endsAt, false));
        }

        $isExpired = false;
        if ($sub) {
            $expiryTarget = $isTrial ? ($trialEndsAt ?: $endsAt) : $endsAt;
            $isExpired = $expiryTarget ? $expiryTarget->isPast() : false;
        }

        $plans = Plan::where('is_active', true)->orderBy('price', 'asc')->get();
        $payments = Payment::with('plan:id,name,slug')
            ->where('shop_id', $shop->id)
            ->orderBy('created_at', 'desc')
            ->get();

        $payuCreds = app(\App\Services\PayUService::class)->getCredentials();

        return response()->json([
            'status' => 'success',
            'data' => [
                'shop_id' => $shop->id,
                'shop_name' => $shop->name,
                'subscription' => $sub,
                'is_trial' => $isTrial,
                'is_expired' => $isExpired,
                'days_remaining' => $daysRemaining,
                'allowed_cycles' => Plan::VALID_CYCLES,
                'trial_days' => Plan::DEFAULT_TRIAL_DAYS,
                'plans' => $plans,
                'payments' => $payments,
                'payu' => [
                    'is_configured' => $payuCreds['is_configured'],
                    'mode' => $payuCreds['mode'],
                ],
            ],
        ]);
    }

    public function checkout(Request $request)
    {
        $shopId = $this->getAdminShopId($request);
        $shop = Shop::with('subscription')->findOrFail($shopId);

        $validated = $request->validate([
            'plan_id' => 'nullable|integer|exists:plans,id',
            'plan_slug' => 'nullable|string|exists:plans,slug',
            'billing_cycle' => 'required|string|in:3_months,6_months,1_year',
            'payment_method' => 'required|string|in:upi,card,netbanking',
            'transaction_reference' => 'nullable|string|max:120',
        ], [
            'billing_cycle.in' => 'Only 3 Months, 6 Months, or 1 Year plans are allowed at checkout.',
        ]);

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
        $txRef = !empty($validated['transaction_reference'])
            ? trim($validated['transaction_reference'])
            : 'SF-' . strtoupper(Str::random(10));

        $result = DB::transaction(function () use ($shop, $plan, $cycle, $months, $amount, $validated, $txRef) {
            $existingSub = $shop->subscription;

            // If renewing the same active plan before expiry, extend from current end date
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

            $payment = Payment::create([
                'shop_id' => $shop->id,
                'plan_id' => $plan->id,
                'amount' => $amount,
                'currency' => 'INR',
                'status' => 'completed',
                'payment_method' => $validated['payment_method'],
                'billing_cycle' => $cycle,
                'duration_months' => $months,
                'transaction_reference' => $txRef,
                'notes' => "{$plan->name} Plan - " . Plan::getCycleLabel($cycle),
            ]);

            if ($existingSub) {
                $existingSub->update([
                    'plan_id' => $plan->id,
                    'status' => 'active',
                    'billing_cycle' => $cycle,
                    'amount_paid' => $amount,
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
                    'amount_paid' => $amount,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'trial_ends_at' => null,
                ]);
                $shop->subscription_id = $subscription->id;
                $shop->save();
                $subscription->load('plan');
            }

            return [
                'subscription' => $subscription,
                'payment' => $payment->load('plan:id,name,slug'),
            ];
        });

        return response()->json([
            'status' => 'success',
            'message' => "{$plan->name} (" . Plan::getCycleLabel($cycle) . ") activated successfully! Payment of ₹" . number_format($amount, 0) . " confirmed.",
            'data' => $result,
        ], 201);
    }

    public function startTrial(Request $request)
    {
        $shopId = $this->getAdminShopId($request);
        $shop = Shop::with('subscription')->findOrFail($shopId);

        $validated = $request->validate([
            'plan_id' => 'nullable|integer|exists:plans,id',
            'plan_slug' => 'nullable|string|exists:plans,slug',
        ]);

        $plan = null;
        if (!empty($validated['plan_id'])) {
            $plan = Plan::find($validated['plan_id']);
        } elseif (!empty($validated['plan_slug'])) {
            $plan = Plan::where('slug', $validated['plan_slug'])->first();
        }
        $plan = $plan ?: (Plan::where('slug', 'growth')->first() ?? Plan::first());

        $hasPriorPayments = Payment::where('shop_id', $shop->id)->where('status', 'completed')->exists();
        if ($shop->subscription && ($shop->subscription->status === 'trialing' || $hasPriorPayments)) {
            return response()->json([
                'status' => 'error',
                'message' => 'This store has already used its 35-day free trial. Please choose a 3, 6, or 12 month plan at checkout.',
            ], 422);
        }

        $trialDays = (int) ($plan->trial_days ?: Plan::DEFAULT_TRIAL_DAYS);
        $startsAt = now();
        $trialEndsAt = now()->addDays($trialDays);

        if ($shop->subscription) {
            $shop->subscription->update([
                'plan_id' => $plan->id,
                'status' => 'trialing',
                'billing_cycle' => 'trial',
                'amount_paid' => 0,
                'starts_at' => $startsAt,
                'ends_at' => $trialEndsAt,
                'trial_ends_at' => $trialEndsAt,
            ]);
            $subscription = $shop->subscription->fresh('plan');
        } else {
            $subscription = Subscription::create([
                'plan_id' => $plan->id,
                'status' => 'trialing',
                'billing_cycle' => 'trial',
                'amount_paid' => 0,
                'starts_at' => $startsAt,
                'ends_at' => $trialEndsAt,
                'trial_ends_at' => $trialEndsAt,
            ]);
            $shop->subscription_id = $subscription->id;
            $shop->save();
            $subscription->load('plan');
        }

        return response()->json([
            'status' => 'success',
            'message' => "{$trialDays}-day free trial started on {$plan->name} plan!",
            'data' => [
                'subscription' => $subscription,
                'trial_days' => $trialDays,
            ],
        ]);
    }
}
