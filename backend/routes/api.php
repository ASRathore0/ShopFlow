<?php

use App\Http\Controllers\Api\AdminCategoryController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminEmployeeController;
use App\Http\Controllers\Api\AdminInventoryController;
use App\Http\Controllers\Api\AdminLocationController;
use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\AdminProductController;
use App\Http\Controllers\Api\AdminReportController;
use App\Http\Controllers\Api\AdminRequestController;
use App\Http\Controllers\Api\AdminShopController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CouponController;
use App\Http\Controllers\Api\PayUController;
use App\Http\Controllers\Api\PublicShopController;
use App\Http\Controllers\Api\SoundboxController;
use App\Http\Controllers\Api\SoundboxWebhookController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Controllers\Api\WhatsAppWebhookController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| ShopsFlow REST API Routes
|--------------------------------------------------------------------------
*/

// Authentication Terminals
Route::get('/login', function () {
    return response()->json([
        'status' => 'error',
        'message' => 'Unauthenticated. Please log in.',
    ], 401);
})->name('login');
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/staff/login', [AuthController::class, 'staffLogin']);

// Open Shop Onboarding & Public Plans (Allows any shop owner to onboard without super admin requirement)
Route::get('/plans', [SubscriptionController::class, 'publicPlans']);
Route::post('/coupons/validate', [CouponController::class, 'validateCode']);
Route::post('/onboard', [AuthController::class, 'publicOnboard']);
Route::post('/auth/register-shop', [AuthController::class, 'publicOnboard']);

// PayU India Hosted Checkout Public Config, Redirect Callback (surl/furl) & Receipt Status
Route::get('/payments/payu/config', [PayUController::class, 'publicConfig']);
Route::match(['get', 'post'], '/payments/payu/callback', [PayUController::class, 'handleCallback']);
Route::get('/payments/payu/status/{txnid}', [PayUController::class, 'getPaymentStatus']);

// Soundbox Direct Sync Webhooks (Paytm, PhonePe, GPay, BharatPe, Bank UPI)
Route::match(['get', 'post'], '/webhooks/soundbox/{provider?}', [SoundboxWebhookController::class, 'handle']);

// Meta WhatsApp Cloud API Webhook (Verification & Delivery Status/Messages)
Route::get('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle']);

// Media Proxy (CORS-friendly media streamer for HTML5 Canvas cropping & manipulation)
Route::get('/media-proxy', function (\Illuminate\Http\Request $request) {
    $url = $request->query('url');
    if (!$url) {
        return response()->json(['error' => 'URL is required'], 400);
    }

    // 1. Check if it refers to local public uploads
    if (str_contains($url, 'uploads/')) {
        $pathPart = substr($url, strpos($url, 'uploads/'));
        $pathPart = explode('?', $pathPart)[0];
        $localPath = public_path($pathPart);
        if (file_exists($localPath)) {
            $mime = mime_content_type($localPath) ?: 'image/jpeg';
            return response()->file($localPath, [
                'Access-Control-Allow-Origin' => '*',
                'Access-Control-Allow-Methods' => 'GET, OPTIONS',
                'Access-Control-Allow-Headers' => '*',
                'Content-Type' => $mime,
                'Cache-Control' => 'public, max-age=86400',
            ]);
        }
    }

    // 2. Remote URL fallback
    try {
        $response = \Illuminate\Support\Facades\Http::timeout(10)->get($url);
        if ($response->successful()) {
            $contentType = $response->header('Content-Type') ?: 'image/jpeg';
            return response($response->body(), 200, [
                'Access-Control-Allow-Origin' => '*',
                'Access-Control-Allow-Methods' => 'GET, OPTIONS',
                'Access-Control-Allow-Headers' => '*',
                'Content-Type' => $contentType,
                'Cache-Control' => 'public, max-age=86400',
            ]);
        }
    } catch (\Throwable $e) {
        // Fall through
    }

    return response()->json(['error' => 'Unable to retrieve media'], 404);
});

// Public Customer Shop Routes
Route::get('/public/showcase-shops', [PublicShopController::class, 'showcaseShops']);
Route::get('/shops', [PublicShopController::class, 'listShops']);
Route::get('/shops/{slug}', [PublicShopController::class, 'showShop']);
Route::get('/shops/{slug}/categories', [PublicShopController::class, 'getCategories']);
Route::get('/shops/{slug}/products', [PublicShopController::class, 'getProducts']);
Route::get('/shops/{slug}/products/{id}', [PublicShopController::class, 'getProductDetail']);
Route::get('/shops/{slug}/search', [PublicShopController::class, 'search']);
Route::post('/shops/{slug}/requests', [PublicShopController::class, 'createCustomerRequest']);
Route::get('/shops/{slug}/session', [PublicShopController::class, 'getCustomerSession']);
Route::post('/shops/{slug}/reservations', [PublicShopController::class, 'createReservation']);

// Customer Request Tracking (no mandatory account required)
Route::get('/requests/track/{requestNumber}', [PublicShopController::class, 'trackRequest']);
Route::get('/requests/{id}/status', function ($id) {
    $req = \App\Models\CustomerRequest::with('assignedEmployee')->findOrFail($id);
    return response()->json(['status' => 'success', 'data' => $req]);
});

// Public Customer Bill Receipt View & PDF Download (Direct copy from WhatsApp / QR)
Route::get('/public/billing/bill/{identifier}/pdf', [BillingController::class, 'getPublicBillPdf']);
Route::get('/public/billing/bill/{identifier}', [BillingController::class, 'getPublicBill']);

// Authenticated Routes (Staff, Admin, Super Admin)
Route::middleware('auth:sanctum')->group(function () {
    // Current user profile, shop switching & authorized shop onboarding
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/switch-shop', [AuthController::class, 'switchShop']);
    Route::post('/auth/register-shop', [AuthController::class, 'registerShop']);

    // Staff Portal APIs
    Route::prefix('staff')->group(function () {
        Route::get('/dashboard', [StaffController::class, 'dashboard']);
        Route::get('/requests', [StaffController::class, 'requests']);
        Route::post('/requests/{id}/accept', [StaffController::class, 'acceptRequest']);
        Route::post('/requests/{id}/found', [StaffController::class, 'markFound']);
        Route::post('/requests/{id}/complete', [StaffController::class, 'completeRequest']);
        Route::get('/products/{id}/location', [StaffController::class, 'getProductLocation']);
        Route::get('/scan', [StaffController::class, 'scanBarcode']);
        Route::post('/status', [StaffController::class, 'updateStatus']);
        Route::put('/profile', [StaffController::class, 'updateProfile']);
        Route::post('/profile/avatar', [StaffController::class, 'uploadAvatar']);

        // Staff Billing POS
        Route::get('/billing/status', [BillingController::class, 'getBillingStatus']);
        Route::get('/billing/products', [BillingController::class, 'getPosProducts']);
        Route::get('/billing/customers/search', [BillingController::class, 'searchCustomers']);
        Route::post('/billing/create', [BillingController::class, 'createBill']);
        Route::get('/billing/invoices', [BillingController::class, 'getInvoices']);
        Route::get('/billing/invoices/{id}', [BillingController::class, 'getInvoice']);
        Route::put('/billing/invoices/{id}', [BillingController::class, 'updateBill']);
        Route::delete('/billing/invoices/{id}', [BillingController::class, 'deleteInvoice']);
        Route::post('/billing/invoices/{id}/send-whatsapp', [BillingController::class, 'sendWhatsApp']);
        Route::get('/billing/due-bills', [BillingController::class, 'getDueBills']);
        Route::post('/billing/invoices/{id}/settle', [BillingController::class, 'settleDuePayment']);
        Route::post('/billing/invoices/{id}/send-reminder', [BillingController::class, 'sendDueReminder']);
        Route::post('/billing/reset', [BillingController::class, 'resetBillingData']);
        Route::post('/billing/quick-tags', [BillingController::class, 'updateQuickTags']);
        Route::post('/billing/price-presets', [BillingController::class, 'updatePricePresets']);

        // Staff Soundbox Sync
        Route::get('/billing/soundbox/devices', [SoundboxController::class, 'getDevices']);
        Route::post('/billing/soundbox/devices', [SoundboxController::class, 'storeDevice']);
        Route::put('/billing/soundbox/devices/{id}', [SoundboxController::class, 'updateDevice']);
        Route::delete('/billing/soundbox/devices/{id}', [SoundboxController::class, 'deleteDevice']);
        Route::post('/billing/soundbox/simulate', [SoundboxController::class, 'simulatePayment']);
        Route::get('/billing/soundbox/poll-status', [SoundboxController::class, 'pollStatus']);
        Route::get('/billing/soundbox/transactions', [SoundboxController::class, 'getTransactions']);
        Route::get('/billing/soundbox/reconciliation', [SoundboxController::class, 'getReconciliation']);
    });

    // Shop Admin APIs
    Route::prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'dashboard']);
        
        // Products
        Route::get('/products', [AdminProductController::class, 'index']);
        Route::post('/products', [AdminProductController::class, 'store']);
        Route::post('/products/upload-image', [AdminProductController::class, 'uploadImage']);
        Route::get('/products/{id}', [AdminProductController::class, 'show']);
        Route::put('/products/{id}', [AdminProductController::class, 'update']);
        Route::delete('/products/{id}', [AdminProductController::class, 'destroy']);

        // Categories
        Route::get('/categories', [AdminCategoryController::class, 'index']);
        Route::post('/categories', [AdminCategoryController::class, 'store']);
        Route::post('/categories/reorder', [AdminCategoryController::class, 'reorder']);
        Route::put('/categories/{id}', [AdminCategoryController::class, 'update']);
        Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy']);

        // Inventory
        Route::get('/inventory', [AdminInventoryController::class, 'index']);
        Route::post('/inventory/adjust', [AdminInventoryController::class, 'adjustStock']);

        // Locations
        Route::get('/locations', [AdminLocationController::class, 'index']);
        Route::get('/locations/hierarchy', [AdminLocationController::class, 'hierarchy']);
        Route::post('/locations', [AdminLocationController::class, 'store']);
        Route::put('/locations/{id}', [AdminLocationController::class, 'update']);
        Route::delete('/locations/{id}', [AdminLocationController::class, 'destroy']);

        // Requests & Queue Management
        Route::get('/requests', [AdminRequestController::class, 'index']);
        Route::post('/requests/{id}/assign', [AdminRequestController::class, 'assignStaff']);
        Route::post('/requests/{id}/priority', [AdminRequestController::class, 'updatePriority']);
        Route::post('/requests/{id}/status', [AdminRequestController::class, 'updateStatus']);

        // Employees
        Route::get('/employees', [AdminEmployeeController::class, 'index']);
        Route::post('/employees', [AdminEmployeeController::class, 'store']);
        Route::put('/employees/{id}', [AdminEmployeeController::class, 'update']);
        Route::delete('/employees/{id}', [AdminEmployeeController::class, 'destroy']);

        // Orders & Reservations
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::put('/orders/{id}/status', [AdminOrderController::class, 'updateStatus']);

        // Analytics & Reports
        Route::get('/reports', [AdminReportController::class, 'reports']);

        // POS & Billing System
        Route::get('/billing/status', [BillingController::class, 'getBillingStatus']);
        Route::get('/billing/products', [BillingController::class, 'getPosProducts']);
        Route::get('/billing/customers/search', [BillingController::class, 'searchCustomers']);
        Route::post('/billing/create', [BillingController::class, 'createBill']);
        Route::get('/billing/invoices', [BillingController::class, 'getInvoices']);
        Route::get('/billing/invoices/{id}', [BillingController::class, 'getInvoice']);
        Route::put('/billing/invoices/{id}', [BillingController::class, 'updateBill']);
        Route::delete('/billing/invoices/{id}', [BillingController::class, 'deleteInvoice']);
        Route::post('/billing/invoices/{id}/send-whatsapp', [BillingController::class, 'sendWhatsApp']);
        Route::get('/billing/due-bills', [BillingController::class, 'getDueBills']);
        Route::post('/billing/invoices/{id}/settle', [BillingController::class, 'settleDuePayment']);
        Route::post('/billing/invoices/{id}/send-reminder', [BillingController::class, 'sendDueReminder']);
        Route::post('/billing/reset', [BillingController::class, 'resetBillingData']);
        Route::post('/billing/quick-tags', [BillingController::class, 'updateQuickTags']);
        Route::post('/billing/price-presets', [BillingController::class, 'updatePricePresets']);

        // Soundbox Device Management & Direct Sync
        Route::get('/billing/soundbox/devices', [SoundboxController::class, 'getDevices']);
        Route::post('/billing/soundbox/devices', [SoundboxController::class, 'storeDevice']);
        Route::put('/billing/soundbox/devices/{id}', [SoundboxController::class, 'updateDevice']);
        Route::delete('/billing/soundbox/devices/{id}', [SoundboxController::class, 'deleteDevice']);
        Route::post('/billing/soundbox/simulate', [SoundboxController::class, 'simulatePayment']);
        Route::get('/billing/soundbox/poll-status', [SoundboxController::class, 'pollStatus']);
        Route::get('/billing/soundbox/transactions', [SoundboxController::class, 'getTransactions']);
        Route::get('/billing/soundbox/reconciliation', [SoundboxController::class, 'getReconciliation']);

        // Shop Profile & QR
        Route::get('/shop', [AdminShopController::class, 'show']);
        Route::put('/shop', [AdminShopController::class, 'update']);
        Route::post('/shop/upload-logo', [AdminShopController::class, 'uploadLogo']);
        Route::post('/shop/upload-payment-qr', [AdminShopController::class, 'uploadPaymentQr']);
        Route::post('/shop/upload-hero-banner', [AdminShopController::class, 'uploadHeroBanner']);

        // Store Subscription, 35-Day Trial & 3/6/12 Month Plan Checkout (Direct + PayU Gateway)
        Route::get('/subscription', [SubscriptionController::class, 'getShopSubscription']);
        Route::post('/subscription/checkout', [SubscriptionController::class, 'checkout']);
        Route::post('/subscription/start-trial', [SubscriptionController::class, 'startTrial']);
        Route::post('/subscription/payu/initiate', [PayUController::class, 'initiateSubscriptionCheckout']);
        Route::post('/subscription/payu/verify/{txnid}', [PayUController::class, 'verifyPendingTransaction']);
    });

    // Super Admin APIs
    Route::prefix('super-admin')->group(function () {
        Route::get('/payment-gateway/payu', [PayUController::class, 'getGatewayConfig']);
        Route::put('/payment-gateway/payu', [PayUController::class, 'updateGatewayConfig']);
        Route::post('/payment-gateway/payu/test', [PayUController::class, 'testGatewayConfig']);
        Route::get('/dashboard', [SuperAdminController::class, 'dashboard']);
        Route::get('/shops', [SuperAdminController::class, 'listShops']);
        Route::post('/shops', [SuperAdminController::class, 'createShop']);
        Route::get('/shops/{id}', [SuperAdminController::class, 'showShop']);
        Route::put('/shops/{id}/update-whatsapp', [SuperAdminController::class, 'updateWhatsAppConfig']);
        Route::get('/shops/{id}/whatsapp-config', [SuperAdminController::class, 'getWhatsAppConfig']);
        Route::put('/shops/{id}/whatsapp-config', [SuperAdminController::class, 'updateWhatsAppConfig']);
        Route::post('/shops/{id}/whatsapp-test', [SuperAdminController::class, 'testWhatsAppConfig']);
        Route::put('/shops/{id}', [SuperAdminController::class, 'updateShop']);
        Route::put('/shops/{id}/plan', [SuperAdminController::class, 'updatePlan']);
        Route::put('/shops/{id}/toggle-status', [SuperAdminController::class, 'toggleShopStatus']);
        Route::put('/shops/{id}/toggle-billing', [SuperAdminController::class, 'toggleShopBilling']);

        // Subscription Coupons Management
        Route::get('/coupons', [CouponController::class, 'index']);
        Route::post('/coupons', [CouponController::class, 'store']);
        Route::put('/coupons/{id}', [CouponController::class, 'update']);
        Route::post('/coupons/{id}/toggle', [CouponController::class, 'toggle']);
        Route::delete('/coupons/{id}', [CouponController::class, 'destroy']);

        // Marketing Hero Live Demo URL
        Route::get('/settings/live-demo', [SuperAdminController::class, 'getLiveDemoUrl']);
        Route::put('/settings/live-demo', [SuperAdminController::class, 'updateLiveDemoUrl']);
        Route::put('/shops/{id}/toggle-soundbox', [SuperAdminController::class, 'toggleShopSoundbox']);
        Route::delete('/shops/{id}', [SuperAdminController::class, 'deleteShop']);
        Route::get('/shops/{id}/credentials', [SuperAdminController::class, 'getShopCredentials']);
        Route::post('/shops/{id}/credentials', [SuperAdminController::class, 'createShopCredential']);
        Route::post('/shops/{id}/reset-owner-password', [SuperAdminController::class, 'resetOwnerPassword']);
        Route::get('/plans', [SuperAdminController::class, 'listPlans']);
        Route::get('/users', [SuperAdminController::class, 'listUsers']);
    });
});
