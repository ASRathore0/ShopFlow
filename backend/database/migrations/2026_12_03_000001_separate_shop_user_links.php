<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\Shop;
use App\Models\ShopUser;
use App\Models\User;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Keep every shop's admin panel isolated: remove super_admin pivot rows from shop_users
        $superAdminIds = User::where('role', 'super_admin')->pluck('id');
        if ($superAdminIds->isNotEmpty()) {
            ShopUser::whereIn('user_id', $superAdminIds)->delete();
        }
        ShopUser::where('role', 'super_admin')->delete();

        // Keep demo shopowner@example.com isolated to its own store (abc-electronics)
        $defaultOwner = User::where('email', 'shopowner@example.com')->first();
        $abcShop = Shop::where('slug', 'abc-electronics')->first();
        if ($defaultOwner && $abcShop) {
            ShopUser::where('user_id', $defaultOwner->id)
                ->where('shop_id', '!=', $abcShop->id)
                ->delete();

            if ($defaultOwner->current_shop_id !== $abcShop->id) {
                $defaultOwner->current_shop_id = $abcShop->id;
                $defaultOwner->save();
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // No reverse action required
    }
};
