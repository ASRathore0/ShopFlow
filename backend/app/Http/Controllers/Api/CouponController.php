<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\Plan;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CouponController extends Controller
{
    protected function ensureSuperAdmin(Request $request): void
    {
        if (!$request->user() || $request->user()->role !== 'super_admin') {
            abort(403, 'Unauthorized. Super Admin access required.');
        }
    }

    /**
     * Public: Validate a coupon code against a plan and billing cycle.
     */
    public function validateCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'plan_slug' => 'required|string|max:60',
            'billing_cycle' => 'required|string|in:3_months,6_months,1_year',
        ]);

        $code = strtoupper(trim($validated['code']));
        $coupon = Coupon::where('code', $code)->first();
        if (!$coupon) {
            return response()->json([
                'status' => 'error',
                'message' => 'Invalid coupon code. Please check and try again.',
            ], 404);
        }

        $plan = Plan::where('slug', $validated['plan_slug'])->first();
        if (!$plan) {
            return response()->json([
                'status' => 'error',
                'message' => 'Selected plan not found.',
            ], 422);
        }

        $originalAmount = (float) $plan->getCycleAmount($validated['billing_cycle']);
        $eval = $coupon->evaluate($originalAmount, $plan->slug, $validated['billing_cycle']);

        if (!$eval['valid']) {
            return response()->json([
                'status' => 'error',
                'message' => $eval['message'],
            ], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => $eval['message'],
            'data' => $eval,
        ]);
    }

    /**
     * Super Admin: List all coupons.
     */
    public function index(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $coupons = Coupon::orderByDesc('created_at')->get();

        return response()->json([
            'status' => 'success',
            'data' => $coupons,
        ]);
    }

    /**
     * Super Admin: Create a new coupon (auto-generates code if omitted).
     */
    public function store(Request $request)
    {
        $this->ensureSuperAdmin($request);

        $validated = $request->validate([
            'code' => 'nullable|string|max:50',
            'description' => 'nullable|string|max:255',
            'discount_type' => 'required|string|in:percent,fixed',
            'discount_value' => 'required|numeric|min:1',
            'max_discount_amount' => 'nullable|numeric|min:1',
            'min_amount' => 'nullable|numeric|min:0',
            'max_uses' => 'nullable|integer|min:1',
            'applicable_plans' => 'nullable|array',
            'applicable_cycles' => 'nullable|array',
            'expires_at' => 'nullable|date',
            'is_active' => 'nullable|boolean',
        ]);

        if ($validated['discount_type'] === 'percent' && $validated['discount_value'] > 99) {
            return response()->json([
                'status' => 'error',
                'message' => 'Percentage discount must be between 1% and 99%.',
            ], 422);
        }

        $code = strtoupper(preg_replace('/[^A-Za-z0-9\-_]/', '', trim((string) ($validated['code'] ?? ''))));
        if ($code === '') {
            do {
                $code = 'SF' . strtoupper(Str::random(6));
            } while (Coupon::where('code', $code)->exists());
        } elseif (Coupon::where('code', $code)->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => "Coupon code '{$code}' already exists.",
            ], 422);
        }

        $coupon = Coupon::create([
            'code' => $code,
            'description' => $validated['description'] ?? null,
            'discount_type' => $validated['discount_type'],
            'discount_value' => $validated['discount_value'],
            'max_discount_amount' => $validated['discount_type'] === 'percent' ? ($validated['max_discount_amount'] ?? null) : null,
            'min_amount' => $validated['min_amount'] ?? null,
            'max_uses' => $validated['max_uses'] ?? null,
            'applicable_plans' => !empty($validated['applicable_plans']) ? array_values($validated['applicable_plans']) : null,
            'applicable_cycles' => !empty($validated['applicable_cycles']) ? array_values($validated['applicable_cycles']) : null,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => "Coupon '{$coupon->code}' created successfully!",
            'data' => $coupon,
        ], 201);
    }

    /**
     * Super Admin: Update an existing coupon.
     */
    public function update(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);
        $coupon = Coupon::findOrFail($id);

        $validated = $request->validate([
            'description' => 'nullable|string|max:255',
            'discount_type' => 'sometimes|required|string|in:percent,fixed',
            'discount_value' => 'sometimes|required|numeric|min:1',
            'max_discount_amount' => 'nullable|numeric|min:1',
            'min_amount' => 'nullable|numeric|min:0',
            'max_uses' => 'nullable|integer|min:1',
            'applicable_plans' => 'nullable|array',
            'applicable_cycles' => 'nullable|array',
            'expires_at' => 'nullable|date',
            'is_active' => 'nullable|boolean',
        ]);

        $type = $validated['discount_type'] ?? $coupon->discount_type;
        $value = $validated['discount_value'] ?? $coupon->discount_value;
        if ($type === 'percent' && $value > 99) {
            return response()->json([
                'status' => 'error',
                'message' => 'Percentage discount must be between 1% and 99%.',
            ], 422);
        }

        $coupon->update([
            'description' => array_key_exists('description', $validated) ? $validated['description'] : $coupon->description,
            'discount_type' => $type,
            'discount_value' => $value,
            'max_discount_amount' => $type === 'percent'
                ? (array_key_exists('max_discount_amount', $validated) ? $validated['max_discount_amount'] : $coupon->max_discount_amount)
                : null,
            'min_amount' => array_key_exists('min_amount', $validated) ? $validated['min_amount'] : $coupon->min_amount,
            'max_uses' => array_key_exists('max_uses', $validated) ? $validated['max_uses'] : $coupon->max_uses,
            'applicable_plans' => array_key_exists('applicable_plans', $validated)
                ? (!empty($validated['applicable_plans']) ? array_values($validated['applicable_plans']) : null)
                : $coupon->applicable_plans,
            'applicable_cycles' => array_key_exists('applicable_cycles', $validated)
                ? (!empty($validated['applicable_cycles']) ? array_values($validated['applicable_cycles']) : null)
                : $coupon->applicable_cycles,
            'expires_at' => array_key_exists('expires_at', $validated) ? $validated['expires_at'] : $coupon->expires_at,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $coupon->is_active,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => "Coupon '{$coupon->code}' updated.",
            'data' => $coupon->fresh(),
        ]);
    }

    /**
     * Super Admin: Quick toggle active / disabled.
     */
    public function toggle(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);
        $coupon = Coupon::findOrFail($id);
        $coupon->is_active = !$coupon->is_active;
        $coupon->save();

        return response()->json([
            'status' => 'success',
            'message' => "Coupon '{$coupon->code}' " . ($coupon->is_active ? 'activated.' : 'disabled.'),
            'data' => $coupon,
        ]);
    }

    /**
     * Super Admin: Delete a coupon.
     */
    public function destroy(Request $request, $id)
    {
        $this->ensureSuperAdmin($request);
        $coupon = Coupon::findOrFail($id);
        $code = $coupon->code;
        $coupon->delete();

        return response()->json([
            'status' => 'success',
            'message' => "Coupon '{$code}' deleted.",
        ]);
    }
}
