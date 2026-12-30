<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\CustomerRequest;
use App\Models\CustomerSession;
use App\Models\Employee;
use App\Models\Inventory;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RequestAssignment;
use App\Models\RequestItem;
use App\Models\RequestStatusHistory;
use App\Models\Reservation;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PublicShopController extends Controller
{
    public function listShops()
    {
        $shops = Shop::where('is_active', true)->withCount(['products', 'categories'])->get();

        return response()->json([
            'status' => 'success',
            'data' => $shops,
        ]);
    }

    /**
     * Public showcase for marketing page: exposes ONLY shop name, slug, logo, and category.
     */
    public function showcaseShops()
    {
        $shops = Shop::where('is_active', true)
            ->orderByDesc('created_at')
            ->limit(24)
            ->get(['id', 'name', 'slug', 'logo_url', 'shop_type']);

        $liveDemoUrl = \App\Models\Setting::whereNull('shop_id')
            ->where('group', 'marketing')
            ->where('key', 'live_demo_url')
            ->value('value') ?: '/shop/abc-electronics';

        return response()->json([
            'status' => 'success',
            'data' => $shops,
            'live_demo_url' => $liveDemoUrl,
        ]);
    }

    public function showShop(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->where('is_active', true)->firstOrFail();

        // Auto-record showroom visitor / QR scan session
        $sessionToken = $request->input('session_token') ?: $request->header('X-Customer-Session');
        if ($sessionToken) {
            try {
                $session = CustomerSession::firstOrCreate(
                    ['shop_id' => $shop->id, 'session_token' => $sessionToken],
                    [
                        'customer_code' => 'CUS-' . strtoupper(\Illuminate\Support\Str::random(4)),
                        'device_info' => substr($request->userAgent() ?? '', 0, 250),
                        'last_active_at' => now(),
                    ]
                );
                $session->touch();
            } catch (\Throwable $e) {
                // Ignore transient race condition on duplicate session
            }
        }

        $categories = Category::where('shop_id', $shop->id)
            ->where('is_active', true)
            ->withCount(['products' => function ($q) {
                $q->where('status', 'active');
            }])
            ->orderBy('display_order', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $featuredProducts = Product::where('shop_id', $shop->id)
            ->where('status', 'active')
            ->with(['primaryImage', 'images', 'variants'])
            ->orderBy('request_count', 'desc')
            ->take(6)
            ->get();

        $totalProductsCount = Product::where('shop_id', $shop->id)
            ->where('status', 'active')
            ->count();

        return response()->json([
            'status' => 'success',
            'data' => [
                'shop' => $shop,
                'categories' => $categories,
                'featured_products' => $featuredProducts,
                'total_products_count' => $totalProductsCount,
            ],
        ]);
    }

    public function getCategories($slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();

        $categories = Category::where('shop_id', $shop->id)
            ->where('is_active', true)
            ->withCount(['products' => function ($q) {
                $q->where('status', 'active');
            }])
            ->orderBy('display_order', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $categories,
        ]);
    }

    public function getProducts(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();

        $query = Product::where('shop_id', $shop->id)
            ->where('status', 'active')
            ->with(['category', 'primaryImage', 'images', 'variants.inventory']);

        // Search query
        if ($request->filled('q')) {
            $term = $request->q;
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                  ->orWhere('brand', 'like', "%{$term}%")
                  ->orWhere('sku', 'like', "%{$term}%")
                  ->orWhere('model', 'like', "%{$term}%")
                  ->orWhere('barcode', 'like', "%{$term}%");
            });

            // Increment search count for insights
            Product::where('shop_id', $shop->id)->where('name', 'like', "%{$term}%")->increment('search_count');
        }

        // Category filter
        if ($request->filled('category')) {
            $catSlug = $request->category;
            $query->whereHas('category', function ($q) use ($catSlug) {
                $q->where('slug', $catSlug);
            });
        }

        // Availability filter
        if ($request->filled('availability')) {
            if ($request->availability === 'in_stock') {
                $query->whereHas('inventory', function ($q) {
                    $q->where('available_quantity', '>', 0);
                });
            }
        }

        // Sorting
        $sort = $request->get('sort');
        if ($sort === 'price_asc') {
            $query->orderBy('price', 'asc');
        } elseif ($sort === 'price_desc') {
            $query->orderBy('price', 'desc');
        } elseif ($sort === 'newest') {
            $query->orderBy('created_at', 'desc');
        } elseif ($request->filled('category') || $request->filled('q')) {
            // When filtering by a category or search query, order by popularity then ID
            $query->orderBy('request_count', 'desc')->orderBy('id', 'desc');
        } else {
            // Default "All Products" view:
            // Interleave products across categories round-robin so customers see a balanced
            // mix of all categories instead of a cluster of items from a single category.
            $query->orderByRaw('ROW_NUMBER() OVER (PARTITION BY COALESCE(category_id, 0) ORDER BY request_count DESC, id DESC) ASC')
                  ->orderByRaw('COALESCE(category_id, 0) ASC');
        }

        $perPage = (int) $request->get('per_page', 16);
        $products = $query->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $products,
        ]);
    }

    public function getProductDetail($slug, $id)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();

        $product = Product::where('shop_id', $shop->id)
            ->with(['category', 'images', 'variants.inventory'])
            ->where(function ($q) use ($id) {
                $q->where('id', $id)->orWhere('slug', $id);
            })
            ->firstOrFail();

        // Increment search count
        $product->increment('search_count');

        // Note: For privacy and store security, we do not expose backend rack/shelf in customer API.
        // Instead we expose customer-friendly availability.
        return response()->json([
            'status' => 'success',
            'data' => [
                'product' => $product,
                'available_in_store' => $product->total_available_stock > 0,
                'stock_status' => $product->stock_status,
                'store_message' => $product->total_available_stock > 0
                    ? 'In stock at this store. Press "Show Me This Product" for direct physical assistance.'
                    : 'Currently out of physical stock. Ask our staff for incoming shipment details.',
            ],
        ]);
    }

    public function search(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();
        $term = $request->get('q', '');

        if (strlen($term) < 2) {
            return response()->json(['status' => 'success', 'data' => []]);
        }

        $products = Product::where('shop_id', $shop->id)
            ->where('status', 'active')
            ->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                  ->orWhere('brand', 'like', "%{$term}%")
                  ->orWhere('sku', 'like', "%{$term}%")
                  ->orWhere('model', 'like', "%{$term}%");
            })
            ->with(['primaryImage'])
            ->take(8)
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $products,
        ]);
    }

    public function createCustomerRequest(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();

        $request->validate([
            'product_id' => 'required|exists:products,id',
            'variant_id' => 'nullable|exists:product_variants,id',
            'quantity' => 'nullable|integer|min:1|max:10',
            'request_type' => 'nullable|string', // show_product, check_variant, ask_staff
            'customer_notes' => 'nullable|string|max:500',
            'session_token' => 'nullable|string',
            'customer_name' => 'nullable|string|max:100',
            'customer_phone' => 'nullable|string|max:20',
        ]);

        $product = Product::with(['variants', 'location'])->where('shop_id', $shop->id)->findOrFail($request->product_id);
        $variant = $request->variant_id ? ProductVariant::with('location')->find($request->variant_id) : $product->variants->first();

        // Location priority: variant location -> product primary location
        $locationId = ($variant && $variant->location_id) ? $variant->location_id : $product->primary_location_id;

        // Customer session handling
        $sessionToken = $request->session_token;
        $session = null;
        if ($sessionToken) {
            $session = CustomerSession::where('shop_id', $shop->id)->where('session_token', $sessionToken)->first();
        }

        if (!$session) {
            $sessionToken = 'cs_' . Str::random(32);
            $randomCode = 'CUS-' . strtoupper(Str::random(4));
            $session = CustomerSession::create([
                'shop_id' => $shop->id,
                'session_token' => $sessionToken,
                'customer_code' => $randomCode,
                'name' => $request->customer_name,
                'phone' => $request->customer_phone,
                'device_info' => $request->header('User-Agent'),
                'last_active_at' => now(),
                'is_active' => true,
            ]);
        } else {
            $session->update([
                'last_active_at' => now(),
                'name' => $request->customer_name ?: $session->name,
                'phone' => $request->customer_phone ?: $session->phone,
            ]);
        }

        // Calculate queue position
        $waitingCount = CustomerRequest::where('shop_id', $shop->id)->whereIn('status', ['waiting', 'assigned'])->count();
        $queuePosition = $waitingCount + 1;

        // Generate unique request number REQ-2026-XXXXXX
        $reqNumber = 'REQ-' . date('Y') . '-' . str_pad((string) (CustomerRequest::count() + 1028), 6, '0', STR_PAD_LEFT);

        // Auto assignment logic
        // 1. Find online staff in this shop
        // 2. Prefer staff with fewest active requests
        $assignedStaff = Employee::where('shop_id', $shop->id)
            ->where('status', 'online')
            ->orderBy('active_requests_count', 'asc')
            ->first();

        $initialStatus = $assignedStaff ? 'assigned' : 'waiting';

        $customerRequest = CustomerRequest::create([
            'shop_id' => $shop->id,
            'customer_session_id' => $session->id,
            'request_number' => $reqNumber,
            'request_type' => $request->input('request_type', 'show_product'),
            'status' => $initialStatus,
            'priority' => 'normal',
            'assigned_employee_id' => $assignedStaff ? $assignedStaff->id : null,
            'queue_position' => $queuePosition,
            'customer_notes' => $request->customer_notes,
            'accepted_at' => $assignedStaff ? now() : null,
        ]);

        // Create Request Item
        $variantDesc = $variant ? $variant->name : 'Standard';
        RequestItem::create([
            'customer_request_id' => $customerRequest->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant ? $variant->id : null,
            'location_id' => $locationId,
            'quantity' => $request->input('quantity', 1),
            'variant_description' => $variantDesc,
            'notes' => $request->customer_notes,
        ]);

        // Status history
        RequestStatusHistory::create([
            'customer_request_id' => $customerRequest->id,
            'status' => 'waiting',
            'notes' => 'Customer initiated "Show Me This Product" from store QR portal.',
        ]);

        if ($assignedStaff) {
            $assignedStaff->increment('active_requests_count');
            RequestAssignment::create([
                'customer_request_id' => $customerRequest->id,
                'employee_id' => $assignedStaff->id,
                'assigned_by_type' => 'auto',
                'status' => 'assigned',
            ]);
            RequestStatusHistory::create([
                'customer_request_id' => $customerRequest->id,
                'status' => 'assigned',
                'employee_id' => $assignedStaff->id,
                'notes' => "Auto-assigned to staff member {$assignedStaff->name}",
            ]);

            // Create notification for staff
            if ($assignedStaff->user_id) {
                Notification::create([
                    'shop_id' => $shop->id,
                    'user_id' => $assignedStaff->user_id,
                    'type' => 'new_request',
                    'title' => "New Product Request ({$reqNumber})",
                    'message' => "Customer {$session->customer_code} wants to see {$product->name} ({$variantDesc})",
                    'data' => ['request_id' => $customerRequest->id, 'request_number' => $reqNumber],
                ]);
            }
        }

        // Increment product request count
        $product->increment('request_count');

        // Load relations for response
        $customerRequest->load(['items.product.primaryImage', 'items.variant', 'assignedEmployee']);

        return response()->json([
            'status' => 'success',
            'message' => 'Your request has been sent to the shop team!',
            'data' => [
                'request' => $customerRequest,
                'session_token' => $sessionToken,
                'customer_code' => $session->customer_code,
                'queue_position' => $queuePosition,
                'estimated_wait_minutes' => max(2, $queuePosition * 3),
            ],
        ]);
    }

    public function trackRequest($requestNumber)
    {
        $request = CustomerRequest::with([
            'items.product.primaryImage',
            'items.variant',
            'assignedEmployee',
            'statusHistory.employee',
            'shop',
        ])
        ->where('request_number', $requestNumber)
        ->firstOrFail();

        return response()->json([
            'status' => 'success',
            'data' => $request,
        ]);
    }

    public function getCustomerSession(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();
        $token = $request->query('session_token');

        if (!$token) {
            return response()->json(['status' => 'success', 'data' => null]);
        }

        $session = CustomerSession::where('shop_id', $shop->id)
            ->where('session_token', $token)
            ->with(['requests' => function ($q) {
                $q->with(['items.product.primaryImage', 'items.variant', 'assignedEmployee'])
                  ->orderBy('created_at', 'desc');
            }])
            ->first();

        return response()->json([
            'status' => 'success',
            'data' => $session,
        ]);
    }

    public function createReservation(Request $request, $slug)
    {
        $shop = Shop::where('slug', $slug)->firstOrFail();

        $request->validate([
            'product_id' => 'required|exists:products,id',
            'variant_id' => 'nullable|exists:product_variants,id',
            'customer_name' => 'required|string|max:100',
            'customer_phone' => 'required|string|max:20',
            'quantity' => 'nullable|integer|min:1|max:5',
        ]);

        $product = Product::with(['variants', 'location'])->where('shop_id', $shop->id)->findOrFail($request->product_id);
        $variant = $request->variant_id ? ProductVariant::with('location')->find($request->variant_id) : $product->variants->first();
        $unitPrice = $variant ? $variant->effective_price : $product->price;
        $qty = $request->input('quantity', 1);

        $orderNumber = 'ORD-' . date('Y') . '-' . rand(1000, 9999);

        // 1. Create Order
        $order = Order::create([
            'shop_id' => $shop->id,
            'order_number' => $orderNumber,
            'type' => 'reservation',
            'status' => 'reserved',
            'total_amount' => $unitPrice * $qty,
            'customer_name' => $request->customer_name,
            'customer_phone' => $request->customer_phone,
            'pickup_deadline' => now()->addHours(24),
        ]);

        // 2. Create Order Item
        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant ? $variant->id : null,
            'quantity' => $qty,
            'unit_price' => $unitPrice,
            'total_price' => $unitPrice * $qty,
        ]);

        // 3. Create Reservation
        $res = Reservation::create([
            'shop_id' => $shop->id,
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant ? $variant->id : null,
            'customer_name' => $request->customer_name,
            'customer_phone' => $request->customer_phone,
            'quantity' => $qty,
            'status' => 'confirmed',
            'expires_at' => now()->addHours(24),
        ]);

        // 4. Update Inventory Reserved Quantity
        $inventory = Inventory::where('shop_id', $shop->id)->where('product_id', $product->id)->first();
        if ($inventory) {
            $inventory->increment('reserved_quantity', $qty);
        }

        // 5. Customer Session Handling
        $sessionToken = $request->input('session_token');
        $session = null;
        if ($sessionToken) {
            $session = CustomerSession::where('shop_id', $shop->id)->where('session_token', $sessionToken)->first();
        }
        if (!$session) {
            $sessionToken = 'cs_' . Str::random(32);
            $session = CustomerSession::create([
                'shop_id' => $shop->id,
                'session_token' => $sessionToken,
                'customer_code' => 'RES-' . strtoupper(Str::random(4)),
                'name' => $request->customer_name,
                'phone' => $request->customer_phone,
                'device_info' => $request->header('User-Agent'),
                'last_active_at' => now(),
                'is_active' => true,
            ]);
        } else {
            $session->update([
                'name' => $request->customer_name ?: $session->name,
                'phone' => $request->customer_phone ?: $session->phone,
                'last_active_at' => now(),
            ]);
        }

        // 6. Find Online Staff to Auto-Assign or Leave in Waiting Queue
        $assignedStaff = Employee::where('shop_id', $shop->id)
            ->where('status', 'online')
            ->orderBy('active_requests_count', 'asc')
            ->first();

        $initialStatus = $assignedStaff ? 'assigned' : 'waiting';
        $locationId = ($variant && $variant->location_id) ? $variant->location_id : $product->primary_location_id;
        $reqNumber = 'RES-' . date('Y') . '-' . str_pad((string) (CustomerRequest::count() + 1028), 6, '0', STR_PAD_LEFT);
        $queuePosition = CustomerRequest::where('shop_id', $shop->id)->whereIn('status', ['waiting', 'assigned'])->count() + 1;

        // 7. Create CustomerRequest with request_type = 'reservation' so it appears in Live Queue
        $customerRequest = CustomerRequest::create([
            'shop_id' => $shop->id,
            'customer_session_id' => $session->id,
            'request_number' => $reqNumber,
            'request_type' => 'reservation',
            'status' => $initialStatus,
            'priority' => 'high',
            'assigned_employee_id' => $assignedStaff ? $assignedStaff->id : null,
            'queue_position' => $queuePosition,
            'customer_notes' => "In-Store Pickup Reservation #{$orderNumber} by {$request->customer_name} ({$request->customer_phone}). Item: {$product->name} x{$qty}. Hold guaranteed for 24h.",
            'accepted_at' => $assignedStaff ? now() : null,
        ]);

        $variantDesc = $variant ? $variant->name : 'Standard';
        RequestItem::create([
            'customer_request_id' => $customerRequest->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant ? $variant->id : null,
            'location_id' => $locationId,
            'quantity' => $qty,
            'variant_description' => $variantDesc,
            'notes' => "Hold for 24h pickup: Order #{$orderNumber}",
        ]);

        RequestStatusHistory::create([
            'customer_request_id' => $customerRequest->id,
            'status' => 'waiting',
            'notes' => "Customer placed 24h in-store pickup reservation #{$orderNumber}.",
        ]);

        if ($assignedStaff) {
            $assignedStaff->increment('active_requests_count');
            RequestAssignment::create([
                'customer_request_id' => $customerRequest->id,
                'employee_id' => $assignedStaff->id,
                'assigned_by_type' => 'auto',
                'status' => 'assigned',
            ]);
            RequestStatusHistory::create([
                'customer_request_id' => $customerRequest->id,
                'status' => 'assigned',
                'employee_id' => $assignedStaff->id,
                'notes' => "Reservation assigned to staff member {$assignedStaff->name}",
            ]);
        }

        // 8. Create In-App Notifications for ALL staff and shop admin/owner
        $staffUserIds = Employee::where('shop_id', $shop->id)
            ->whereNotNull('user_id')
            ->pluck('user_id')
            ->toArray();

        $adminUserIds = User::where(function ($q) use ($shop) {
            $q->where('current_shop_id', $shop->id)
              ->whereIn('role', ['shop_owner', 'manager', 'admin']);
        })->orWhere('id', $shop->owner_id)->pluck('id')->toArray();

        $allTargetUserIds = array_unique(array_merge($staffUserIds, $adminUserIds));

        foreach ($allTargetUserIds as $targetUserId) {
            Notification::create([
                'shop_id' => $shop->id,
                'user_id' => $targetUserId,
                'type' => 'new_reservation',
                'title' => "New Product Reservation ({$orderNumber})",
                'message' => "Customer {$request->customer_name} ({$request->customer_phone}) reserved {$qty}x {$product->name} for 24h pickup.",
                'data' => [
                    'order_id' => $order->id,
                    'order_number' => $orderNumber,
                    'request_id' => $customerRequest->id,
                    'request_number' => $reqNumber,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'customer_name' => $request->customer_name,
                    'customer_phone' => $request->customer_phone,
                    'total_amount' => $order->total_amount,
                ],
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Reservation confirmed! Your item will be held for 24 hours.',
            'data' => [
                'order' => $order->load('items.product'),
                'reservation' => $res,
                'request' => $customerRequest->load(['items.product.primaryImage', 'items.variant', 'assignedEmployee']),
                'session_token' => $sessionToken,
            ],
        ]);
    }
}
