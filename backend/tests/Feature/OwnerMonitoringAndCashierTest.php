<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OwnerMonitoringAndCashierTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_dashboard_returns_kpi_chart_top_products_alerts_and_live_feed(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $cashierToken = $cashier->createToken('cashier')->plainTextToken;

        $products = Product::query()->orderBy('id')->take(2)->get();
        $first = $products[0];
        $second = $products[1];
        $second->update(['stock' => 4]);

        // Cashier completes a transaction
        $this->withToken($cashierToken)
            ->postJson('/api/transactions', [
                'items' => [
                    ['product_id' => $first->id, 'quantity' => 3],
                    ['product_id' => $second->id, 'quantity' => 1],
                ],
                'discount' => 500,
                'tax' => 0,
                'payment_method' => 'cash',
                'amount_paid' => 50000,
            ])
            ->assertCreated();

        $expectedRevenue = ($first->price * 3) + $second->price - 500;
        $expectedProfit = (($first->price - $first->cost_price) * 3)
            + ($second->price - $second->cost_price)
            - 500;

        $this->app['auth']->forgetGuards();

        // Cashier is blocked from owner dashboard
        $this->withToken($cashierToken)
            ->getJson('/api/owner/dashboard')
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();

        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $this->withToken($ownerToken)
            ->getJson('/api/owner/dashboard?range=today')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.kpi.total_revenue', $expectedRevenue)
            ->assertJsonPath('data.kpi.estimated_profit', $expectedProfit)
            ->assertJsonPath('data.kpi.total_transactions', 1)
            ->assertJsonPath('data.kpi.average_order_value', $expectedRevenue)
            ->assertJsonCount(24, 'data.sales_chart')
            ->assertJsonPath('data.top_products.0.product_id', $first->id)
            ->assertJsonPath('data.low_stock_alerts.0.id', $second->id)
            ->assertJsonCount(1, 'data.recent_transactions');

        $this->withToken($ownerToken)
            ->getJson('/api/owner/dashboard?range=7days')
            ->assertOk()
            ->assertJsonCount(7, 'data.sales_chart');
    }

    public function test_owner_can_void_transaction_and_export_csv(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $product = Product::query()->firstOrFail();
        $initialStock = $product->stock;

        $cashierToken = $cashier->createToken('cashier')->plainTextToken;
        $createRes = $this->withToken($cashierToken)
            ->postJson('/api/transactions', [
                'items' => [['product_id' => $product->id, 'quantity' => 4]],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'qris',
                'amount_paid' => $product->price * 4,
            ])
            ->assertCreated();

        $transactionId = $createRes->json('data.id');
        $invoiceNumber = $createRes->json('data.invoice_number');
        $this->assertSame($initialStock - 4, $product->fresh()->stock);

        $this->app['auth']->forgetGuards();

        // Cashier cannot void
        $this->withToken($cashierToken)
            ->postJson("/api/transactions/{$transactionId}/void")
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();

        $ownerToken = $owner->createToken('owner')->plainTextToken;
        $this->withToken($ownerToken)
            ->postJson("/api/transactions/{$transactionId}/void")
            ->assertOk()
            ->assertJsonPath('data.status', 'void');

        // Stock restored and mutation recorded
        $this->assertSame($initialStock, $product->fresh()->stock);
        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $product->id,
            'type' => 'in',
            'quantity' => 4,
            'note' => 'Void '.$invoiceNumber,
        ]);

        // Cannot void twice
        $this->withToken($ownerToken)
            ->postJson("/api/transactions/{$transactionId}/void")
            ->assertStatus(422);

        // Export CSV
        $exportResponse = $this->withToken($ownerToken)
            ->get('/api/owner/transactions/export');

        $exportResponse->assertOk();
        $this->assertStringContainsString(
            'text/csv',
            (string) $exportResponse->headers->get('Content-Type')
        );
        $csvContent = $exportResponse->streamedContent();
        $this->assertStringContainsString($invoiceNumber, $csvContent);
        $this->assertStringContainsString('Invoice,Tanggal,Kasir', $csvContent);
    }

    public function test_owner_can_crud_cashiers_and_toggle_active_status(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $ownerToken = $owner->createToken('owner')->plainTextToken;

        $this->withToken($ownerToken)
            ->getJson('/api/owner/cashiers')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $createRes = $this->withToken($ownerToken)
            ->postJson('/api/owner/cashiers', [
                'name' => 'Kasir Malam',
                'email' => 'kasir2@wahyuintan.com',
                'password' => 'secret123',
                'is_active' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('data.role', 'cashier');

        $cashierId = $createRes->json('data.id');

        $this->withToken($ownerToken)
            ->putJson("/api/owner/cashiers/{$cashierId}", [
                'name' => 'Kasir Shift 2',
                'email' => 'kasir2@wahyuintan.com',
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Kasir Shift 2')
            ->assertJsonPath('data.is_active', false);

        // Cannot access owner record via cashiers endpoint
        $this->withToken($ownerToken)
            ->deleteJson("/api/owner/cashiers/{$owner->id}")
            ->assertStatus(404);

        // Unused cashier gets deleted; seeded cashier with transaction gets deactivated
        $this->withToken($ownerToken)
            ->deleteJson("/api/owner/cashiers/{$cashierId}")
            ->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $cashierId]);

        $seededCashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $product = Product::query()->firstOrFail();
        Transaction::query()->create([
            'invoice_number' => 'INV-20261206-9999',
            'user_id' => $seededCashier->id,
            'subtotal' => $product->price,
            'discount' => 0,
            'tax' => 0,
            'grand_total' => $product->price,
            'payment_method' => 'cash',
            'amount_paid' => $product->price,
            'change_amount' => 0,
            'status' => 'completed',
        ]);

        $this->withToken($ownerToken)
            ->deleteJson("/api/owner/cashiers/{$seededCashier->id}")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);
    }
}
