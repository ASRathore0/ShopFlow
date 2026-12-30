<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'description',
        'discount_type',
        'discount_value',
        'max_discount_amount',
        'min_amount',
        'max_uses',
        'used_count',
        'applicable_plans',
        'applicable_cycles',
        'expires_at',
        'is_active',
    ];

    protected $casts = [
        'discount_value' => 'float',
        'max_discount_amount' => 'float',
        'min_amount' => 'float',
        'max_uses' => 'integer',
        'used_count' => 'integer',
        'applicable_plans' => 'array',
        'applicable_cycles' => 'array',
        'expires_at' => 'datetime',
        'is_active' => 'boolean',
    ];

    protected $appends = ['status_label'];

    public function getStatusLabelAttribute(): string
    {
        if (!$this->is_active) {
            return 'disabled';
        }
        if ($this->expires_at && $this->expires_at->isPast()) {
            return 'expired';
        }
        if ($this->max_uses !== null && $this->used_count >= $this->max_uses) {
            return 'exhausted';
        }
        return 'active';
    }

    /**
     * Evaluate whether this coupon applies to a given checkout amount, plan slug, and billing cycle.
     */
    public function evaluate(float $originalAmount, ?string $planSlug = null, ?string $billingCycle = null): array
    {
        if (!$this->is_active) {
            return ['valid' => false, 'message' => 'This coupon code is currently inactive.'];
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return ['valid' => false, 'message' => 'This coupon code has expired.'];
        }

        if ($this->max_uses !== null && $this->used_count >= $this->max_uses) {
            return ['valid' => false, 'message' => 'This coupon code has reached its maximum usage limit.'];
        }

        if ($this->min_amount !== null && $originalAmount < (float) $this->min_amount) {
            return [
                'valid' => false,
                'message' => 'Minimum order amount of ₹' . number_format((float) $this->min_amount, 0) . ' is required for this coupon.',
            ];
        }

        if (is_array($this->applicable_plans) && count($this->applicable_plans) > 0 && $planSlug) {
            if (!in_array(strtolower($planSlug), array_map('strtolower', $this->applicable_plans), true)) {
                return ['valid' => false, 'message' => 'This coupon does not apply to the selected plan.'];
            }
        }

        if (is_array($this->applicable_cycles) && count($this->applicable_cycles) > 0 && $billingCycle) {
            if (!in_array($billingCycle, $this->applicable_cycles, true)) {
                return ['valid' => false, 'message' => 'This coupon does not apply to the selected billing duration.'];
            }
        }

        $discount = 0.0;
        if ($this->discount_type === 'percent') {
            $pct = max(0.0, min(100.0, (float) $this->discount_value));
            $discount = round(($originalAmount * $pct) / 100, 2);
            if ($this->max_discount_amount !== null && $this->max_discount_amount > 0) {
                $discount = min($discount, (float) $this->max_discount_amount);
            }
        } else {
            $discount = min($originalAmount, max(0.0, (float) $this->discount_value));
        }

        // Keep at least ₹1 payable for PayU gateway transactions
        $maxAllowedDiscount = max(0.0, $originalAmount - 1.0);
        if ($discount > $maxAllowedDiscount && $originalAmount > 1.0) {
            $discount = round($maxAllowedDiscount, 2);
        }

        $finalAmount = round(max(1.0, $originalAmount - $discount), 2);

        return [
            'valid' => true,
            'code' => $this->code,
            'discount_type' => $this->discount_type,
            'discount_value' => (float) $this->discount_value,
            'original_amount' => round($originalAmount, 2),
            'discount_amount' => round($discount, 2),
            'final_amount' => $finalAmount,
            'label' => $this->discount_type === 'percent'
                ? rtrim(rtrim(number_format((float) $this->discount_value, 2), '0'), '.') . '% OFF'
                : '₹' . number_format((float) $this->discount_value, 0) . ' OFF',
            'message' => 'Coupon applied successfully!',
        ];
    }
}
