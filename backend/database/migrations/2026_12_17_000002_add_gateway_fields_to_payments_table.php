<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'payment_gateway')) {
                $table->string('payment_gateway')->default('manual')->after('payment_method');
            }
            if (!Schema::hasColumn('payments', 'gateway_payment_id')) {
                $table->string('gateway_payment_id')->nullable()->after('transaction_reference');
            }
            if (!Schema::hasColumn('payments', 'bank_ref_num')) {
                $table->string('bank_ref_num')->nullable()->after('gateway_payment_id');
            }
            if (!Schema::hasColumn('payments', 'failure_reason')) {
                $table->string('failure_reason')->nullable()->after('notes');
            }
            if (!Schema::hasColumn('payments', 'gateway_payload')) {
                $table->json('gateway_payload')->nullable()->after('failure_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            foreach (['payment_gateway', 'gateway_payment_id', 'bank_ref_num', 'failure_reason', 'gateway_payload'] as $col) {
                if (Schema::hasColumn('payments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
