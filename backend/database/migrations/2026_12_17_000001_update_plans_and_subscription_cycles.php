<?php

use App\Models\Plan;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            if (!Schema::hasColumn('plans', 'price_3_months')) {
                $table->decimal('price_3_months', 10, 2)->default(0.00)->after('price');
            }
            if (!Schema::hasColumn('plans', 'price_6_months')) {
                $table->decimal('price_6_months', 10, 2)->default(0.00)->after('price_3_months');
            }
            if (!Schema::hasColumn('plans', 'price_1_year')) {
                $table->decimal('price_1_year', 10, 2)->default(0.00)->after('price_6_months');
            }
            if (!Schema::hasColumn('plans', 'trial_days')) {
                $table->integer('trial_days')->default(35)->after('price_1_year');
            }
        });

        Schema::table('subscriptions', function (Blueprint $table) {
            if (!Schema::hasColumn('subscriptions', 'billing_cycle')) {
                $table->string('billing_cycle')->default('3_months')->after('status'); // trial, 3_months, 6_months, 1_year
            }
            if (!Schema::hasColumn('subscriptions', 'amount_paid')) {
                $table->decimal('amount_paid', 10, 2)->default(0.00)->after('billing_cycle');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'billing_cycle')) {
                $table->string('billing_cycle')->nullable()->after('payment_method'); // 3_months, 6_months, 1_year
            }
            if (!Schema::hasColumn('payments', 'duration_months')) {
                $table->integer('duration_months')->default(3)->after('billing_cycle');
            }
            if (!Schema::hasColumn('payments', 'notes')) {
                $table->string('notes')->nullable()->after('transaction_reference');
            }
        });

        // Update plans to realistic INR pricing with mandatory 3M / 6M / 1Y checkout cycles & 35-day trial
        $planConfigs = [
            'starter' => [
                'name' => 'Starter',
                'price' => 499.00,
                'price_3_months' => 1399.00,
                'price_6_months' => 2599.00,
                'price_1_year' => 4999.00,
                'trial_days' => 35,
                'billing_period' => '3_months',
                'max_employees' => 3,
                'max_products' => 500,
                'features' => [
                    'Up to 3 staff members',
                    'Store entrance QR generator',
                    'Customer digital catalog & search',
                    'Physical shelf breadcrumbs',
                    'POS Counter Billing & Receipts',
                    '35-day free full-feature trial',
                ],
                'is_active' => true,
            ],
            'growth' => [
                'name' => 'Growth',
                'price' => 799.00,
                'price_3_months' => 2199.00,
                'price_6_months' => 4199.00,
                'price_1_year' => 7999.00,
                'trial_days' => 35,
                'billing_period' => '3_months',
                'max_employees' => 8,
                'max_products' => 2500,
                'features' => [
                    'Up to 8 staff members',
                    'Interactive 2D store layout map',
                    'Auto request dispatching',
                    'UPI Soundbox Multi-Account Sync',
                    'WhatsApp Bill & Due Reminders',
                    '35-day free full-feature trial',
                ],
                'is_active' => true,
            ],
            'business' => [
                'name' => 'Business',
                'price' => 1599.00,
                'price_3_months' => 4399.00,
                'price_6_months' => 8399.00,
                'price_1_year' => 15999.00,
                'trial_days' => 35,
                'billing_period' => '3_months',
                'max_employees' => 25,
                'max_products' => 15000,
                'features' => [
                    'Up to 25 staff members',
                    'Multi-floor department layout',
                    'Automated inventory & demand loss',
                    'WhatsApp Meta/Twilio API Integration',
                    'Priority onboarding & support',
                    '35-day free full-feature trial',
                ],
                'is_active' => true,
            ],
            'enterprise' => [
                'name' => 'Enterprise',
                'price' => 2999.00,
                'price_3_months' => 8299.00,
                'price_6_months' => 15999.00,
                'price_1_year' => 29999.00,
                'trial_days' => 35,
                'billing_period' => '3_months',
                'max_employees' => 200,
                'max_products' => 50000,
                'features' => [
                    'Unlimited staff & multi-branch',
                    'Dedicated account manager',
                    'Custom ERP & API webhooks',
                    'SLA guarantee & custom branding',
                    '35-day free full-feature trial',
                ],
                'is_active' => true,
            ],
        ];

        foreach ($planConfigs as $slug => $cfg) {
            Plan::updateOrCreate(['slug' => $slug], $cfg);
        }

        // Normalize existing subscription billing_cycle if still blank/default
        DB::table('subscriptions')->where('status', 'trialing')->update(['billing_cycle' => 'trial']);
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['billing_cycle', 'duration_months', 'notes']);
        });
        Schema::table('subscriptions', function (Blueprint $table) {
            $table->dropColumn(['billing_cycle', 'amount_paid']);
        });
        Schema::table('plans', function (Blueprint $table) {
            $table->dropColumn(['price_3_months', 'price_6_months', 'price_1_year', 'trial_days']);
        });
    }
};
