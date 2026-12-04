<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Employee;
use App\Models\EmployeeShift;
use App\Models\Inventory;
use App\Models\Location;
use App\Models\LocationAisle;
use App\Models\LocationFloor;
use App\Models\LocationRack;
use App\Models\LocationSection;
use App\Models\LocationShelf;
use App\Models\Plan;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Shop;
use App\Models\ShopUser;
use App\Models\SoundboxDevice;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class BrandedComputerHubSeeder extends Seeder
{
    public function run(): void
    {
        $this->command?->info("Seeding Branded Computer Hub (Nehru Place, Delhi) shop & catalog...");

        // 1. Subscription & Plan
        $plan = Plan::where('slug', 'business')->first() ?? Plan::where('slug', 'growth')->first() ?? Plan::first();
        if (!$plan) {
            $plan = Plan::create([
                'name' => 'Business',
                'slug' => 'business',
                'price' => 299.00,
                'billing_period' => 'monthly',
                'max_employees' => 25,
                'max_products' => 5000,
                'is_active' => true,
            ]);
        }

        $sub = Subscription::create([
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subMonths(1),
            'ends_at' => now()->addYear(),
        ]);

        // 2. Shop Configuration
        $shopSlug = 'branded-computer-hub';
        $existing = Shop::where('slug', $shopSlug)->first();
        if ($existing) {
            $existing->delete();
        }

        $shop = Shop::create([
            'name' => 'Branded Computer Hub',
            'slug' => $shopSlug,
            'description' => "Delhi's trusted destination in Nehru Place for Open Box & A+ Certified Refurbished Laptops, Apple MacBooks, Corporate Desktops, Tiny CPUs, Workstations & Monitors with testing warranty.",
            'shop_type' => 'electronics',
            'logo_url' => null,
            'phone' => '+91 99583 83860',
            'email' => 'owner@brandedcomputerhub.in',
            'address' => 'Shop No. 104, 1st Floor, Meghdoot Building, Nehru Place, New Delhi - 110019',
            'opening_hours' => 'Mon - Sat: 10:30 AM - 8:00 PM',
            'brand_color' => '#2563EB',
            'is_open' => true,
            'subscription_id' => $sub->id,
            'is_active' => true,
            'billing_enabled' => true,
            'soundbox_enabled' => true,
            'bill_tagline' => 'Open Box & Certified Refurbished Laptops · Desktops · Tiny CPUs · Nehru Place, Delhi',
            'bill_terms' => "1. 7-Day Testing Replacement & 6-Month Hardware Warranty on Refurbished Laptops/CPUs.\n2. Open Box units carry balance manufacturer warranty as per serial number.\n3. No physical damage, liquid spill, or burnt IC covered under warranty.",
            'auto_send_whatsapp_bill' => 1,
            'customer_portal_settings' => [
                'tagline' => 'Open Box & Refurbished Laptops, Desktops & Tiny CPUs',
                'city' => 'New Delhi',
                'state' => 'Delhi',
                'postal_code' => '110019',
                'landmark' => 'Nehru Place IT Market',
                'whatsapp_number' => '9958383860',
                'action_button_mode' => 'whatsapp',
                'action_button_show_me_label' => 'SHOW ME',
                'action_button_label' => 'INQUIRE ON WHATSAPP',
                'enable_advance_payment' => true,
                'advance_amount_type' => 'fixed',
                'advance_amount_value' => 1000,
                'upi_id' => '9958383860@upi',
                'upi_name' => 'Branded Computer Hub',
                'advance_payment_note' => 'Pay ₹1,000 booking token via UPI and share screenshot on WhatsApp to hold your laptop/CPU unit for live inspection.',
                'theme_preset' => 'midnight_blue',
                'header_style' => 'hero_banner',
                'card_style' => 'modern',
                'hero_title' => 'Branded Computer Hub — Nehru Place',
                'hero_subtitle' => 'Open Box & Grade-A+ Refurbished Laptops, MacBooks, Business CPUs & Custom Builds · Call/WhatsApp: 9958383860',
                'hero_banner_image' => 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
                'banner_mode' => 'overlay',
                'announcement' => '💻 Nehru Place Special: 100% Tested Open-Box & Corporate Refurbished Laptops, Tiny CPUs & MacBooks with Warranty!',
                'exchange_policy' => '7-Day Live Stress-Test Replacement + Up to 6-Month Carry-In Hardware Warranty',
                'wifi_ssid' => 'BCH_NehruPlace_5G',
                'wifi_password' => 'BCH@99583',
                'social_links' => [
                    'whatsapp' => 'https://wa.me/919958383860',
                    'phone' => '+919958383860',
                ],
            ],
        ]);

        // 3. Isolated Shop Owner & Staff Credentials
        $ownerUser = User::firstOrCreate(
            ['email' => 'owner@brandedcomputerhub.in'],
            [
                'name' => 'Branded Computer Hub (Owner)',
                'password' => Hash::make('password123'),
                'role' => 'shop_owner',
                'phone' => '+91 99583 83860',
                'status' => 'active',
                'current_shop_id' => $shop->id,
            ]
        );
        $ownerUser->update(['current_shop_id' => $shop->id]);

        ShopUser::firstOrCreate(
            ['shop_id' => $shop->id, 'user_id' => $ownerUser->id],
            ['role' => 'shop_owner', 'is_active' => true]
        );

        // Floor Staff & Hardware Engineer
        $salesUser = User::firstOrCreate(
            ['email' => 'sales@brandedcomputerhub.in'],
            [
                'name' => 'Rohit Negi (Laptop Sales)',
                'password' => Hash::make('password123'),
                'role' => 'staff',
                'phone' => '+91 99583 83861',
                'status' => 'active',
                'current_shop_id' => $shop->id,
            ]
        );
        ShopUser::firstOrCreate(['shop_id' => $shop->id, 'user_id' => $salesUser->id], ['role' => 'staff', 'is_active' => true]);

        $empSales = Employee::create([
            'shop_id' => $shop->id,
            'user_id' => $salesUser->id,
            'employee_code' => 'BCH-EMP-01',
            'name' => 'Rohit Negi',
            'email' => 'sales@brandedcomputerhub.in',
            'phone' => '+91 99583 83861',
            'role' => 'staff',
            'status' => 'online',
            'assigned_zone' => 'Open Box & Corporate Laptops Bay',
            'active_requests_count' => 0,
            'total_requests_completed' => 38,
        ]);
        EmployeeShift::create(['shop_id' => $shop->id, 'employee_id' => $empSales->id, 'clock_in' => now()->subHours(3), 'status' => 'active']);

        $techUser = User::firstOrCreate(
            ['email' => 'tech@brandedcomputerhub.in'],
            [
                'name' => 'Aman Verma (CPU & Hardware QC)',
                'password' => Hash::make('password123'),
                'role' => 'staff',
                'phone' => '+91 99583 83862',
                'status' => 'active',
                'current_shop_id' => $shop->id,
            ]
        );
        ShopUser::firstOrCreate(['shop_id' => $shop->id, 'user_id' => $techUser->id], ['role' => 'staff', 'is_active' => true]);

        $empTech = Employee::create([
            'shop_id' => $shop->id,
            'user_id' => $techUser->id,
            'employee_code' => 'BCH-EMP-02',
            'name' => 'Aman Verma',
            'email' => 'tech@brandedcomputerhub.in',
            'phone' => '+91 99583 83862',
            'role' => 'staff',
            'status' => 'online',
            'assigned_zone' => 'Desktops, Tiny CPUs & Testing Bench',
            'active_requests_count' => 0,
            'total_requests_completed' => 52,
        ]);
        EmployeeShift::create(['shop_id' => $shop->id, 'employee_id' => $empTech->id, 'clock_in' => now()->subHours(2), 'status' => 'active']);

        // 4. Soundbox Device Setup
        SoundboxDevice::firstOrCreate(
            ['shop_id' => $shop->id, 'name' => 'Nehru Place Main Counter (BharatPe)'],
            [
                'provider' => 'bharatpe',
                'device_id' => 'BP-BCH-9958383860',
                'merchant_id' => 'MID-BCH-9958383860',
                'upi_id' => '9958383860@upi',
                'is_default' => true,
                'is_active' => true,
            ]
        );

        // 5. Showroom Floor & Rack Micro-Locations
        $floorG = LocationFloor::create(['shop_id' => $shop->id, 'name' => 'Nehru Place Showroom Floor (1st Floor)', 'level' => 1, 'code' => 'SF1']);

        $secOpenBox = LocationSection::create(['shop_id' => $shop->id, 'floor_id' => $floorG->id, 'name' => 'Open Box Display Wall', 'code' => 'OBX', 'description' => 'Seal-opened brand warranty laptops & MacBooks']);
        $secRefurb = LocationSection::create(['shop_id' => $shop->id, 'floor_id' => $floorG->id, 'name' => 'Corporate Refurbished Bay', 'code' => 'RFB', 'description' => 'ThinkPad, Latitude & EliteBook business fleet']);
        $secCpu = LocationSection::create(['shop_id' => $shop->id, 'floor_id' => $floorG->id, 'name' => 'Desktops, Tiny CPUs & Towers', 'code' => 'CPU', 'description' => 'Mini/Tiny PCs, Tower CPUs, Workstations']);
        $secMonitor = LocationSection::create(['shop_id' => $shop->id, 'floor_id' => $floorG->id, 'name' => 'Monitors, SSDs & Accessories', 'code' => 'MON', 'description' => 'IPS monitors, NVMe drives, chargers & docks']);

        $aisleO1 = LocationAisle::create(['shop_id' => $shop->id, 'section_id' => $secOpenBox->id, 'name' => 'Aisle O1 (Open Box Showcase)', 'code' => 'O1']);
        $aisleR1 = LocationAisle::create(['shop_id' => $shop->id, 'section_id' => $secRefurb->id, 'name' => 'Aisle R1 (Business Laptops)', 'code' => 'R1']);
        $aisleC1 = LocationAisle::create(['shop_id' => $shop->id, 'section_id' => $secCpu->id, 'name' => 'Aisle C1 (Tiny & Tower CPUs)', 'code' => 'C1']);
        $aisleM1 = LocationAisle::create(['shop_id' => $shop->id, 'section_id' => $secMonitor->id, 'name' => 'Aisle M1 (Monitors & Peripherals)', 'code' => 'M1']);

        $createLoc = function ($floor, $section, $aisle, $rackCode, $pos, $color) use ($shop) {
            $rack = LocationRack::firstOrCreate(['shop_id' => $shop->id, 'aisle_id' => $aisle->id, 'name' => "Rack {$rackCode}", 'code' => $rackCode]);
            $shelf = LocationShelf::firstOrCreate(['shop_id' => $shop->id, 'rack_id' => $rack->id, 'name' => 'Glass Shelf 1', 'code' => 'GS1', 'level' => 1]);
            return Location::create([
                'shop_id' => $shop->id,
                'floor_id' => $floor->id,
                'section_id' => $section->id,
                'aisle_id' => $aisle->id,
                'rack_id' => $rack->id,
                'shelf_id' => $shelf->id,
                'position' => $pos,
                'label' => "{$floor->code}-{$section->code}-{$rackCode}-{$pos}",
                'zone_color' => $color,
                'is_active' => true,
            ]);
        };

        $locOpenBox = $createLoc($floorG, $secOpenBox, $aisleO1, 'RK1', 'Front Glass Cabinet', '#2563EB');
        $locMac = $createLoc($floorG, $secOpenBox, $aisleO1, 'RK2', 'Apple Showcase Desk', '#0EA5E9');
        $locRefurb = $createLoc($floorG, $secRefurb, $aisleR1, 'RK3', 'Business Fleet Rack', '#10B981');
        $locGaming = $createLoc($floorG, $secOpenBox, $aisleO1, 'RK4', 'Gaming & Creator Desk', '#8B5CF6');
        $locCpu = $createLoc($floorG, $secCpu, $aisleC1, 'RK5', 'Tiny & Tower CPU Shelf', '#F59E0B');
        $locMonitor = $createLoc($floorG, $secMonitor, $aisleM1, 'RK6', 'Monitor Wall & Spares', '#EC4899');

        // 6. Categories
        $catOpenBox = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Open Box Laptops',
            'slug' => 'open-box-laptops',
            'icon' => 'Laptop',
            'description' => 'Unused / seal-opened laptops in pristine condition with box & charger',
            'display_order' => 1,
            'is_active' => true,
        ]);

        $catRefurb = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Refurbished Business Laptops',
            'slug' => 'refurbished-business-laptops',
            'icon' => 'Laptop',
            'description' => 'Grade-A+ corporate ThinkPad, Latitude & EliteBook laptops',
            'display_order' => 2,
            'is_active' => true,
        ]);

        $catMacbook = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Apple MacBooks (Open Box & Refurb)',
            'slug' => 'apple-macbooks',
            'icon' => 'Sparkles',
            'description' => 'Low battery cycle count MacBook Air & MacBook Pro units',
            'display_order' => 3,
            'is_active' => true,
        ]);

        $catCpu = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Refurbished Desktops & Tiny CPUs',
            'slug' => 'desktops-tiny-cpus',
            'icon' => 'Layers',
            'description' => 'HP EliteDesk, Dell OptiPlex & Lenovo ThinkCentre Tiny & Tower CPUs',
            'display_order' => 4,
            'is_active' => true,
        ]);

        $catGaming = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Gaming & Workstation PCs',
            'slug' => 'gaming-workstation-pcs',
            'icon' => 'Zap',
            'description' => 'RTX gaming laptops & Xeon/i7 CAD rendering workstation towers',
            'display_order' => 5,
            'is_active' => true,
        ]);

        $catPeripherals = Category::create([
            'shop_id' => $shop->id,
            'name' => 'Monitors, SSDs & Accessories',
            'slug' => 'monitors-ssds-accessories',
            'icon' => 'Tv',
            'description' => 'FHD IPS monitors, NVMe upgrades, OEM chargers & docking stations',
            'display_order' => 6,
            'is_active' => true,
        ]);

        // 7. 24 Realistic Open-Box & Refurbished Inventory Items
        $catalog = [
            // OPEN BOX LAPTOPS (4)
            [
                'cat' => $catOpenBox, 'loc' => $locOpenBox,
                'name' => 'HP Pavilion 15 (Open Box) i5 13th Gen / 16GB / 512GB',
                'brand' => 'HP', 'model' => '15-eg3027TU (Open Box)',
                'price' => 42999.00, 'cost' => 36500.00,
                'desc' => 'Seal-opened display unit, zero scratches, original HP box & 65W adapter. 15.6" FHD IPS anti-glare display, backlit keyboard.',
                'image' => 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-OBX-01',
                'variants' => [
                    ['name' => '16GB RAM / 512GB NVMe (Open Box)', 'price' => 42999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Open Box']],
                    ['name' => '16GB RAM / 1TB NVMe (Upgraded)', 'price' => 45999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '1TB SSD', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catOpenBox, 'loc' => $locOpenBox,
                'name' => 'Lenovo IdeaPad Slim 5 (Open Box) Ryzen 7 7730U / 16GB / 512GB',
                'brand' => 'Lenovo', 'model' => 'IdeaPad Slim 5 (Open Box)',
                'price' => 38999.00, 'cost' => 33000.00,
                'desc' => 'Unused corporate excess open-box stock with metallic chassis, FHD camera privacy shutter, and Type-C PD fast charging.',
                'image' => 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-OBX-02',
                'variants' => [
                    ['name' => '16GB / 512GB (Cloud Grey)', 'price' => 38999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catOpenBox, 'loc' => $locOpenBox,
                'name' => 'Dell Inspiron 5430 (Open Box) i5 13th Gen / 16GB / 512GB',
                'brand' => 'Dell', 'model' => 'Inspiron 14 5430',
                'price' => 44999.00, 'cost' => 38000.00,
                'desc' => '14-inch 16:10 FHD+ ComfortView screen, Thunderbolt 4, fingerprint reader, original Dell box with 10 months brand warranty left.',
                'image' => 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-OBX-03',
                'variants' => [
                    ['name' => '16GB / 512GB (Platinum Silver)', 'price' => 44999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catOpenBox, 'loc' => $locOpenBox,
                'name' => 'ASUS Zenbook 14 OLED (Open Box) i7 12th Gen / 16GB / 512GB',
                'brand' => 'ASUS', 'model' => 'UX3402ZA OLED',
                'price' => 54999.00, 'cost' => 47000.00,
                'desc' => '2.8K 90Hz OLED touchscreen display, ultra-slim 1.39kg aluminum body, Harman Kardon audio, complete open-box kit.',
                'image' => 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-OBX-04',
                'variants' => [
                    ['name' => '16GB / 512GB OLED (Ponder Blue)', 'price' => 54999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Open Box']],
                ],
            ],

            // REFURBISHED BUSINESS LAPTOPS (5)
            [
                'cat' => $catRefurb, 'loc' => $locRefurb,
                'name' => 'Lenovo ThinkPad T14 Gen 2 (Refurb) i5 11th Gen / 16GB / 512GB',
                'brand' => 'Lenovo', 'model' => 'ThinkPad T14 G2',
                'price' => 26999.00, 'cost' => 21000.00,
                'desc' => 'Grade-A+ corporate import. Military-grade durability, legendary backlit ThinkPad keyboard, Thunderbolt 4 & 6-month shop warranty.',
                'image' => 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-RFB-01',
                'variants' => [
                    ['name' => '8GB RAM / 256GB NVMe (Grade A+)', 'price' => 23999.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Condition' => 'Refurbished A+']],
                    ['name' => '16GB RAM / 512GB NVMe (Grade A+)', 'price' => 26999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catRefurb, 'loc' => $locRefurb,
                'name' => 'Dell Latitude 5420 (Refurbished) i5 11th Gen / 16GB / 512GB',
                'brand' => 'Dell', 'model' => 'Latitude 5420',
                'price' => 24999.00, 'cost' => 19500.00,
                'desc' => 'Clean silver corporate unit, Intel Iris Xe graphics, dual-band Wi-Fi 6, fresh Windows 11 Pro licensed, 80%+ battery health.',
                'image' => 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-RFB-02',
                'variants' => [
                    ['name' => '8GB / 256GB NVMe', 'price' => 22499.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Condition' => 'Refurbished A+']],
                    ['name' => '16GB / 512GB NVMe', 'price' => 24999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catRefurb, 'loc' => $locRefurb,
                'name' => 'HP EliteBook 840 G8 (Refurbished) i7 11th Gen / 16GB / 512GB',
                'brand' => 'HP', 'model' => 'EliteBook 840 G8',
                'price' => 31999.00, 'cost' => 25500.00,
                'desc' => 'CNC aluminum unibody, Bang & Olufsen speakers, ultra-slim travel laptop with original Type-C charger & 6 months warranty.',
                'image' => 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-RFB-03',
                'variants' => [
                    ['name' => '16GB / 512GB NVMe', 'price' => 31999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Refurbished A+']],
                    ['name' => '32GB / 1TB NVMe (Dev Spec)', 'price' => 36999.00, 'attrs' => ['RAM' => '32GB', 'Storage' => '1TB SSD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catRefurb, 'loc' => $locRefurb,
                'name' => 'Lenovo ThinkPad X1 Carbon Gen 9 (Refurb) i7 11th Gen / 16GB / 512GB',
                'brand' => 'Lenovo', 'model' => 'X1 Carbon Gen 9',
                'price' => 39999.00, 'cost' => 32000.00,
                'desc' => 'Carbon-fiber flagship ultrabook (only 1.13kg), 14" 16:10 anti-glare IPS display, quad speakers, mint corporate condition.',
                'image' => 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-RFB-04',
                'variants' => [
                    ['name' => '16GB / 512GB NVMe', 'price' => 39999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catRefurb, 'loc' => $locRefurb,
                'name' => 'Dell Latitude 7490 (Budget Refurb) i5 8th Gen / 8GB / 256GB',
                'brand' => 'Dell', 'model' => 'Latitude 7490',
                'price' => 16999.00, 'cost' => 13200.00,
                'desc' => 'Best-selling student & office laptop in Nehru Place. Windows 11 compatible 8th Gen Quad-Core, backlit keyboard & fresh SSD.',
                'image' => 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-RFB-05',
                'variants' => [
                    ['name' => '8GB / 256GB SSD', 'price' => 16999.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Condition' => 'Refurbished A+']],
                    ['name' => '16GB / 512GB SSD', 'price' => 19999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Condition' => 'Refurbished A+']],
                ],
            ],

            // APPLE MACBOOKS (3)
            [
                'cat' => $catMacbook, 'loc' => $locMac,
                'name' => 'Apple MacBook Air M1 (Open Box) 8GB / 256GB Space Grey',
                'brand' => 'Apple', 'model' => 'MacBook Air M1 (A2337)',
                'price' => 49999.00, 'cost' => 42500.00,
                'desc' => 'Open box mint unit with under 20 battery cycles, Retina True Tone display, fanless silent design & original 30W Type-C adapter.',
                'image' => 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-MAC-01',
                'variants' => [
                    ['name' => '8GB / 256GB (Space Grey)', 'price' => 49999.00, 'attrs' => ['Chip' => 'M1', 'Storage' => '256GB', 'Condition' => 'Open Box']],
                    ['name' => '16GB / 512GB (Space Grey)', 'price' => 61999.00, 'attrs' => ['Chip' => 'M1', 'Storage' => '512GB', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catMacbook, 'loc' => $locMac,
                'name' => 'Apple MacBook Air M2 (Open Box) 13.6" 8GB / 256GB Midnight',
                'brand' => 'Apple', 'model' => 'MacBook Air M2 (A2681)',
                'price' => 64999.00, 'cost' => 56500.00,
                'desc' => 'Liquid Retina display with MagSafe 3 charging, 1080p FaceTime HD camera, complete box pack with under 15 battery cycles.',
                'image' => 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-MAC-02',
                'variants' => [
                    ['name' => '8GB / 256GB (Midnight)', 'price' => 64999.00, 'attrs' => ['Chip' => 'M2', 'Storage' => '256GB', 'Condition' => 'Open Box']],
                    ['name' => '16GB / 512GB (Starlight)', 'price' => 78999.00, 'attrs' => ['Chip' => 'M2', 'Storage' => '512GB', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catMacbook, 'loc' => $locMac,
                'name' => 'Apple MacBook Pro 14" M1 Pro (Refurb) 16GB / 512GB',
                'brand' => 'Apple', 'model' => 'MacBook Pro 14 M1 Pro',
                'price' => 84999.00, 'cost' => 73000.00,
                'desc' => 'ProMotion 120Hz XDR display, 16GB Unified RAM, 512GB NVMe, MagSafe + HDMI + SD card slot. Ideal for 4K video editing & coding.',
                'image' => 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-MAC-03',
                'variants' => [
                    ['name' => '16GB / 512GB (Silver)', 'price' => 84999.00, 'attrs' => ['Chip' => 'M1 Pro', 'Storage' => '512GB', 'Condition' => 'Refurbished A+']],
                ],
            ],

            // DESKTOPS & TINY CPUs (5)
            [
                'cat' => $catCpu, 'loc' => $locCpu,
                'name' => 'HP EliteDesk 800 G5 Mini Tiny CPU (i5 9th Gen / 16GB / 512GB)',
                'brand' => 'HP', 'model' => 'EliteDesk 800 G5 Mini',
                'price' => 14999.00, 'cost' => 11500.00,
                'desc' => 'Palm-sized ultra-compact business CPU with dual DisplayPort + Type-C, built-in Wi-Fi, silent cooling & 65W OEM adapter.',
                'image' => 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-CPU-01',
                'variants' => [
                    ['name' => '8GB / 256GB NVMe Tiny CPU', 'price' => 12499.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Form' => 'Tiny PC']],
                    ['name' => '16GB / 512GB NVMe Tiny CPU', 'price' => 14999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Form' => 'Tiny PC']],
                ],
            ],
            [
                'cat' => $catCpu, 'loc' => $locCpu,
                'name' => 'Dell OptiPlex 7080 Micro Tiny CPU (i5 10th Gen / 16GB / 512GB)',
                'brand' => 'Dell', 'model' => 'OptiPlex 7080 Micro',
                'price' => 18499.00, 'cost' => 14500.00,
                'desc' => '10th Gen 6-Core/12-Thread micro desktop CPU built for 24x7 office, POS billing counters, trading & Tally Prime setups.',
                'image' => 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-CPU-02',
                'variants' => [
                    ['name' => '8GB / 256GB NVMe', 'price' => 15999.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Form' => 'Micro PC']],
                    ['name' => '16GB / 512GB NVMe', 'price' => 18499.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Form' => 'Micro PC']],
                ],
            ],
            [
                'cat' => $catCpu, 'loc' => $locCpu,
                'name' => 'Lenovo ThinkCentre M720q Tiny CPU (i5 8th Gen / 8GB / 256GB)',
                'brand' => 'Lenovo', 'model' => 'ThinkCentre M720q',
                'price' => 10999.00, 'cost' => 8400.00,
                'desc' => 'Windows 11 supported 8th Gen tiny CPU, mounts neatly behind any VESA monitor. Great for billing counters, schools & labs.',
                'image' => 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-CPU-03',
                'variants' => [
                    ['name' => '8GB / 256GB SSD', 'price' => 10999.00, 'attrs' => ['RAM' => '8GB', 'Storage' => '256GB SSD', 'Form' => 'Tiny PC']],
                    ['name' => '16GB / 512GB SSD', 'price' => 13499.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Form' => 'Tiny PC']],
                ],
            ],
            [
                'cat' => $catCpu, 'loc' => $locCpu,
                'name' => 'Dell OptiPlex 3070 SFF Tower CPU (i5 9th Gen / 16GB / 512GB)',
                'brand' => 'Dell', 'model' => 'OptiPlex 3070 SFF',
                'price' => 14499.00, 'cost' => 11200.00,
                'desc' => 'Small Form Factor desktop tower CPU with PCIe expansion slot for low-profile graphics card + extra 3.5" HDD bay.',
                'image' => 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-CPU-04',
                'variants' => [
                    ['name' => '16GB / 512GB SSD Tower', 'price' => 14499.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB SSD', 'Form' => 'SFF Tower']],
                ],
            ],
            [
                'cat' => $catCpu, 'loc' => $locCpu,
                'name' => 'HP ProDesk 400 G6 Tower CPU (i7 9th Gen / 16GB / 512GB + 1TB)',
                'brand' => 'HP', 'model' => 'ProDesk 400 G6 MT',
                'price' => 21999.00, 'cost' => 17200.00,
                'desc' => 'Full MicroTower workstation CPU with Intel Core i7 8-Core processor, dual storage (NVMe + 1TB HDD), HDMI & VGA output.',
                'image' => 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-CPU-05',
                'variants' => [
                    ['name' => '16GB / 512GB SSD + 1TB HDD', 'price' => 21999.00, 'attrs' => ['RAM' => '16GB', 'Storage' => '512GB + 1TB', 'Form' => 'Tower CPU']],
                ],
            ],

            // GAMING & WORKSTATIONS (3)
            [
                'cat' => $catGaming, 'loc' => $locGaming,
                'name' => 'ASUS TUF Gaming F15 (Open Box) i5 12th Gen / RTX 3050 / 16GB',
                'brand' => 'ASUS', 'model' => 'FX507ZC4 (Open Box)',
                'price' => 48999.00, 'cost' => 41500.00,
                'desc' => '144Hz FHD gaming display, NVIDIA RTX 3050 4GB GDDR6, MUX Switch, RGB backlit keyboard, complete box pack with warranty.',
                'image' => 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-GAM-01',
                'variants' => [
                    ['name' => '16GB / 512GB / RTX 3050', 'price' => 48999.00, 'attrs' => ['GPU' => 'RTX 3050', 'RAM' => '16GB', 'Condition' => 'Open Box']],
                ],
            ],
            [
                'cat' => $catGaming, 'loc' => $locGaming,
                'name' => 'Dell Precision 3630 Workstation CPU (i7 9th Gen / 32GB / Quadro P2000)',
                'brand' => 'Dell', 'model' => 'Precision 3630 Tower',
                'price' => 34999.00, 'cost' => 28000.00,
                'desc' => 'Dedicated AutoCAD, SolidWorks & Premiere Pro workstation CPU featuring NVIDIA Quadro P2000 5GB GPU & 32GB DDR4.',
                'image' => 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-GAM-02',
                'variants' => [
                    ['name' => '32GB / 512GB NVMe / Quadro P2000', 'price' => 34999.00, 'attrs' => ['GPU' => 'Quadro P2000 5GB', 'RAM' => '32GB', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catGaming, 'loc' => $locGaming,
                'name' => 'Lenovo Legion 5 (Open Box) Ryzen 7 6800H / RTX 3060 6GB / 16GB',
                'brand' => 'Lenovo', 'model' => 'Legion 5 15ARH7H',
                'price' => 64999.00, 'cost' => 55500.00,
                'desc' => '165Hz WQHD 100% sRGB display, RTX 3060 140W TGP GPU, DDR5 RAM, Coldfront 4.0 cooling, near-new open box condition.',
                'image' => 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-GAM-03',
                'variants' => [
                    ['name' => '16GB DDR5 / 512GB / RTX 3060', 'price' => 64999.00, 'attrs' => ['GPU' => 'RTX 3060 6GB', 'RAM' => '16GB DDR5', 'Condition' => 'Open Box']],
                ],
            ],

            // MONITORS, SSDs & ACCESSORIES (4)
            [
                'cat' => $catPeripherals, 'loc' => $locMonitor,
                'name' => 'Dell P2419H 24-Inch Full HD IPS Frameless Monitor (Refurb A+)',
                'brand' => 'Dell', 'model' => 'P2419H 24" IPS',
                'price' => 7499.00, 'cost' => 5600.00,
                'desc' => 'Ultra-thin bezel 24" FHD IPS panel with height-adjustable pivot/rotate stand, HDMI + DisplayPort + USB hub. Zero dead pixels.',
                'image' => 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-MON-01',
                'variants' => [
                    ['name' => '24" FHD IPS (With Height Stand)', 'price' => 7499.00, 'attrs' => ['Size' => '24 Inch', 'Panel' => 'IPS FHD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catPeripherals, 'loc' => $locMonitor,
                'name' => 'HP E243 23.8-Inch Micro-Edge IPS Corporate Monitor (Refurb)',
                'brand' => 'HP', 'model' => 'EliteDisplay E243',
                'price' => 6999.00, 'cost' => 5200.00,
                'desc' => 'Crisp silver bezel IPS display, HDMI + DP + VGA ports, ergonomic 4-way adjustable stand, ideal for dual-screen coding desks.',
                'image' => 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-MON-02',
                'variants' => [
                    ['name' => '23.8" FHD IPS Silver', 'price' => 6999.00, 'attrs' => ['Size' => '23.8 Inch', 'Panel' => 'IPS FHD', 'Condition' => 'Refurbished A+']],
                ],
            ],
            [
                'cat' => $catPeripherals, 'loc' => $locMonitor,
                'name' => 'Crucial P3 / WD SN570 500GB NVMe M.2 Gen3 SSD (Sealed)',
                'brand' => 'Crucial / WD', 'model' => '500GB NVMe PCIe',
                'price' => 3199.00, 'cost' => 2550.00,
                'desc' => 'Brand new sealed high-speed NVMe SSD up to 3500MB/s read speed. Free OS cloning/installation in Nehru Place shop.',
                'image' => 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-ACC-01',
                'variants' => [
                    ['name' => '500GB NVMe SSD', 'price' => 3199.00, 'attrs' => ['Capacity' => '500GB', 'Interface' => 'NVMe M.2']],
                    ['name' => '1TB NVMe SSD', 'price' => 5499.00, 'attrs' => ['Capacity' => '1TB', 'Interface' => 'NVMe M.2']],
                ],
            ],
            [
                'cat' => $catPeripherals, 'loc' => $locMonitor,
                'name' => 'Original OEM 65W Type-C Laptop Charger (Dell / HP / Lenovo)',
                'brand' => 'OEM Original', 'model' => '65W USB-C PD Adapter',
                'price' => 1499.00, 'cost' => 950.00,
                'desc' => 'Genuine pulled/open-box 65W USB-C Power Delivery adapter compatible with ThinkPad, Latitude, EliteBook & MacBook Air.',
                'image' => 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=700&q=80',
                'sku' => 'BCH-ACC-02',
                'variants' => [
                    ['name' => '65W USB-C Original + Power Cord', 'price' => 1499.00, 'attrs' => ['Wattage' => '65W', 'Connector' => 'USB Type-C']],
                ],
            ],
        ];

        // 8. Create all Products, Images, Variants & Inventory
        foreach ($catalog as $index => $item) {
            $product = Product::create([
                'shop_id' => $shop->id,
                'category_id' => $item['cat']->id,
                'primary_location_id' => $item['loc']->id,
                'name' => $item['name'],
                'slug' => Str::slug($item['name']) . '-' . Str::lower(Str::random(4)),
                'sku' => $item['sku'],
                'barcode' => (string) (890500000000 + $index * 137),
                'brand' => $item['brand'],
                'model' => $item['model'],
                'price' => $item['price'],
                'cost' => $item['cost'],
                'description' => $item['desc'],
                'status' => 'active',
                'request_count' => rand(6, 42),
                'search_count' => rand(25, 110),
            ]);

            ProductImage::create([
                'product_id' => $product->id,
                'image_url' => $item['image'],
                'is_primary' => true,
                'display_order' => 1,
            ]);

            foreach ($item['variants'] as $vIdx => $vData) {
                $varSku = $item['sku'] . '-V' . ($vIdx + 1);
                $variant = ProductVariant::create([
                    'product_id' => $product->id,
                    'name' => $vData['name'],
                    'sku' => $varSku,
                    'barcode' => (string) (890600000000 + $index * 100 + $vIdx),
                    'price' => $vData['price'],
                    'attributes' => $vData['attrs'],
                    'location_id' => $item['loc']->id,
                    'is_active' => true,
                ]);

                $qty = rand(3, 14);
                Inventory::create([
                    'shop_id' => $shop->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                    'location_id' => $item['loc']->id,
                    'available_quantity' => $qty,
                    'reserved_quantity' => ($vIdx === 0 && $index % 5 === 0) ? 1 : 0,
                    'reorder_level' => 2,
                    'status' => ($qty <= 3) ? 'low_stock' : 'in_stock',
                ]);
            }
        }

        $this->command?->info("Successfully seeded 'Branded Computer Hub' (Nehru Place, Delhi · slug: branded-computer-hub) with 24 items, categories, racks, Soundbox & staff!");
    }
}
