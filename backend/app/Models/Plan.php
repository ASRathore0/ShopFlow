<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Plan extends Model
{
    public const VALID_CYCLES = ['3_months', '6_months', '1_year'];
    public const DEFAULT_TRIAL_DAYS = 35;

    protected $fillable = [
        'name',
        'slug',
        'price',
        'price_3_months',
        'price_6_months',
        'price_1_year',
        'trial_days',
        'billing_period',
        'max_employees',
        'max_products',
        'features',
        'is_active',
    ];

    protected $casts = [
        'features' => 'array',
        'is_active' => 'boolean',
        'price' => 'decimal:2',
        'price_3_months' => 'decimal:2',
        'price_6_months' => 'decimal:2',
        'price_1_year' => 'decimal:2',
        'trial_days' => 'integer',
    ];

    public function subscriptions()
    {
        return $this->hasMany(Subscription::class);
    }

    public function getCycleAmount(string $cycle): float
    {
        $monthly = (float) $this->price;
        return match ($cycle) {
            '3_months' => (float) ($this->price_3_months > 0 ? $this->price_3_months : round($monthly * 3 * 0.93)),
            '6_months' => (float) ($this->price_6_months > 0 ? $this->price_6_months : round($monthly * 6 * 0.87)),
            '1_year'   => (float) ($this->price_1_year > 0 ? $this->price_1_year : round($monthly * 10)),
            default    => (float) ($this->price_3_months > 0 ? $this->price_3_months : round($monthly * 3 * 0.93)),
        };
    }

    public static function getCycleMonths(string $cycle): int
    {
        return match ($cycle) {
            '3_months' => 3,
            '6_months' => 6,
            '1_year'   => 12,
            default    => 3,
        };
    }

    public static function getCycleLabel(string $cycle): string
    {
        return match ($cycle) {
            '3_months' => '3 Months',
            '6_months' => '6 Months',
            '1_year'   => '1 Year (12 Months)',
            'trial'    => '35-Day Free Trial',
            default    => ucfirst(str_replace('_', ' ', $cycle)),
        };
    }
}
