<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $fillable = [
        'shop_id',
        'plan_id',
        'amount',
        'currency',
        'status',
        'payment_method',
        'payment_gateway',
        'billing_cycle',
        'duration_months',
        'transaction_reference',
        'gateway_payment_id',
        'bank_ref_num',
        'notes',
        'failure_reason',
        'gateway_payload',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'duration_months' => 'integer',
        'gateway_payload' => 'array',
    ];

    public function shop()
    {
        return $this->belongsTo(Shop::class);
    }

    public function plan()
    {
        return $this->belongsTo(Plan::class);
    }
}
