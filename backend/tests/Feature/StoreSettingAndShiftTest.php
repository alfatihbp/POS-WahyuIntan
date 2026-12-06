<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StoreSettingAndShiftTest extends TestCase
{
    use RefreshDatabase;

    public function test_cashier_can_read_settings_and_only_owner_can_update_settings(): void
    {
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();

        $cashierToken = $cashier->createToken('cashier')->plainTextToken;
        $this->withToken($cashierToken)
            ->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.store_name', 'POS Wahyu Intan')
            ->assertJsonPath('data.tax_percentage', 0);

        $this->withToken($cashierToken)
            ->post('/api/settings', [
                'store_name' => 'Hack Store',
                'tax_percentage' => 11,
            ])
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();

        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $logo = UploadedFile::fake()->image('logo.png', 200, 200);

        $updateRes = $this->withToken($ownerToken)
            ->post('/api/settings', [
                'store_name' => 'Toko Wahyu Intan Jaya',
                'address' => 'Jl. Merdeka No. 10, Bandung',
                'phone' => '081234567890',
                'receipt_footer' => 'Hatur nuhun sudah berbelanja!',
                'tax_percentage' => 11,
                'logo' => $logo,
            ])
            ->assertOk()
            ->assertJsonPath('data.store_name', 'Toko Wahyu Intan Jaya')
            ->assertJsonPath('data.tax_percentage', 11);

        $logoUrl = $updateRes->json('data.logo_url');
        $relativePath = ltrim(str_replace('/storage/', '', (string) parse_url($logoUrl, PHP_URL_PATH)), '/');
        Storage::disk('public')->assertExists($relativePath);
    }

    public function test_cashier_shift_lifecycle_links_transactions_and_computes_expected_cash(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $product = Product::query()->firstOrFail();

        $cashierToken = $cashier->createToken('cashier')->plainTextToken;

        // No open shift initially
        $this->withToken($cashierToken)
            ->getJson('/api/shifts/current')
            ->assertOk()
            ->assertJsonPath('data', null);

        // Open shift with 100.000 starting cash
        $openRes = $this->withToken($cashierToken)
            ->postJson('/api/shifts/open', ['starting_cash' => 100000])
            ->assertCreated()
            ->assertJsonPath('data.shift.status', 'open')
            ->assertJsonPath('data.shift.starting_cash', 100000)
            ->assertJsonPath('data.summary.expected_cash', 100000);

        $shiftId = $openRes->json('data.shift.id');

        // Cannot open a second shift while one is open
        $this->withToken($cashierToken)
            ->postJson('/api/shifts/open', ['starting_cash' => 50000])
            ->assertStatus(422);

        // Create 1 cash transaction (2 pcs) and 1 qris transaction (1 pc)
        $cashSaleTotal = $product->price * 2;
        $qrisSaleTotal = $product->price;

        $this->withToken($cashierToken)
            ->postJson('/api/transactions', [
                'items' => [['product_id' => $product->id, 'quantity' => 2]],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'cash',
                'amount_paid' => $cashSaleTotal,
            ])
            ->assertCreated()
            ->assertJsonPath('data.shift_id', $shiftId);

        $this->withToken($cashierToken)
            ->postJson('/api/transactions', [
                'items' => [['product_id' => $product->id, 'quantity' => 1]],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'qris',
                'amount_paid' => $qrisSaleTotal,
            ])
            ->assertCreated()
            ->assertJsonPath('data.shift_id', $shiftId);

        $expectedCash = 100000 + $cashSaleTotal;

        // Current shift summary reflects live cash & non-cash sales
        $this->withToken($cashierToken)
            ->getJson('/api/shifts/current')
            ->assertOk()
            ->assertJsonPath('data.summary.cash_sales', $cashSaleTotal)
            ->assertJsonPath('data.summary.qris_sales', $qrisSaleTotal)
            ->assertJsonPath('data.summary.non_cash_sales', $qrisSaleTotal)
            ->assertJsonPath('data.summary.expected_cash', $expectedCash)
            ->assertJsonPath('data.summary.transactions_count', 2);

        // Close shift with 5000 surplus
        $actualCash = $expectedCash + 5000;
        $this->withToken($cashierToken)
            ->postJson('/api/shifts/close', [
                'actual_cash' => $actualCash,
                'notes' => 'Uang pecahan lebih Rp 5.000',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'closed')
            ->assertJsonPath('data.expected_cash', $expectedCash)
            ->assertJsonPath('data.actual_cash', $actualCash)
            ->assertJsonPath('data.difference', 5000);

        // Cannot close again
        $this->withToken($cashierToken)
            ->postJson('/api/shifts/close', ['actual_cash' => 100000])
            ->assertStatus(422);

        // Cashier blocked from owner shifts list
        $this->withToken($cashierToken)
            ->getJson('/api/owner/shifts')
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();

        // Owner sees shift history
        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $this->withToken($ownerToken)
            ->getJson('/api/owner/shifts')
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.difference', 5000);
    }
}
