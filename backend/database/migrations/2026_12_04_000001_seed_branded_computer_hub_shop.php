<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Artisan;
use App\Models\Shop;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Automatically provisions Branded Computer Hub (Nehru Place, Delhi) on production deploy
        Artisan::call('db:seed', [
            '--class' => 'Database\\Seeders\\BrandedComputerHubSeeder',
            '--force' => true,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $shop = Shop::where('slug', 'branded-computer-hub')->first();
        if ($shop) {
            $shop->delete();
        }
    }
};
