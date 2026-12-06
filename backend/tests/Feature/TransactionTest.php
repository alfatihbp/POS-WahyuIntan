<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TransactionTest extends TestCase
{
    use RefreshDatabase;

    public function test_cashier_can_create_transaction_and_updates_stock_and_mutations(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $token = $cashier->createToken('pos-token')->plainTextToken;

        $products = Product::query()->orderBy('id')->take(2)->get();
        $first = $products[0];
        $second = $products[1];

        $initialFirstStock = $first->stock;
        $initialSecondStock = $second->stock;

        $expectedSubtotal = ($first->price * 2) + ($second->price * 3);
        $discount = 1000;
        $expectedGrandTotal = $expectedSubtotal - $discount;
        $amountPaid = $expectedGrandTotal + 5000;

        $response = $this->withToken($token)
            ->postJson('/api/transactions', [
                'items' => [
                    ['product_id' => $first->id, 'quantity' => 2],
                    ['product_id' => $second->id, 'quantity' => 3],
                ],
                'discount' => $discount,
                'tax' => 0,
                'payment_method' => 'cash',
                'amount_paid' => $amountPaid,
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.subtotal', $expectedSubtotal)
            ->assertJsonPath('data.discount', $discount)
            ->assertJsonPath('data.grand_total', $expectedGrandTotal)
            ->assertJsonPath('data.change_amount', 5000)
            ->assertJsonPath('data.user.name', $cashier->name)
            ->assertJsonCount(2, 'data.items');

        $invoiceNumber = $response->json('data.invoice_number');
        $todayPrefix = 'INV-'.now()->format('Ymd').'-0001';
        $this->assertSame($todayPrefix, $invoiceNumber);

        $this->assertDatabaseHas('products', [
            'id' => $first->id,
            'stock' => $initialFirstStock - 2,
        ]);
        $this->assertDatabaseHas('products', [
            'id' => $second->id,
            'stock' => $initialSecondStock - 3,
        ]);

        $this->assertDatabaseHas('stock_mutations', [
            'product_id' => $first->id,
            'user_id' => $cashier->id,
            'type' => 'out',
            'quantity' => 2,
            'note' => 'Penjualan '.$invoiceNumber,
        ]);

        $this->assertDatabaseHas('transaction_items', [
            'product_id' => $first->id,
            'product_name' => $first->name,
            'price' => $first->price,
            'quantity' => 2,
        ]);

        $secondResponse = $this->withToken($token)
            ->postJson('/api/transactions', [
                'items' => [
                    ['product_id' => $first->id, 'quantity' => 1],
                ],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'qris',
                'amount_paid' => $first->price,
            ])
            ->assertCreated();

        $this->assertSame('INV-'.now()->format('Ymd').'-0002', $secondResponse->json('data.invoice_number'));
    }

    public function test_transaction_rolls_back_when_stock_is_insufficient_or_payment_short(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $token = $cashier->createToken('pos-token')->plainTextToken;

        $products = Product::query()->orderBy('id')->take(2)->get();
        $first = $products[0];
        $second = $products[1];

        $second->update(['stock' => 1]);
        $firstStockBefore = $first->stock;

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'items' => [
                    ['product_id' => $first->id, 'quantity' => 2],
                    ['product_id' => $second->id, 'quantity' => 5],
                ],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'cash',
                'amount_paid' => 500000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->assertSame($firstStockBefore, $first->fresh()->stock);
        $this->assertDatabaseCount('transactions', 0);
        $this->assertDatabaseCount('stock_mutations', 0);

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'items' => [
                    ['product_id' => $first->id, 'quantity' => 1],
                ],
                'discount' => 0,
                'tax' => 0,
                'payment_method' => 'cash',
                'amount_paid' => 100,
            ])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('transactions', 0);
    }

    public function test_transaction_listing_respects_role_date_search_and_detail(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $product = Product::query()->firstOrFail();

        $yesterday = now()->subDay();
        $oldTransaction = Transaction::query()->create([
            'invoice_number' => 'INV-'.$yesterday->format('Ymd').'-0001',
            'user_id' => $cashier->id,
            'subtotal' => $product->price,
            'discount' => 0,
            'tax' => 0,
            'grand_total' => $product->price,
            'payment_method' => 'cash',
            'amount_paid' => $product->price,
            'change_amount' => 0,
            'status' => 'completed',
        ]);
        Transaction::query()->where('id', $oldTransaction->id)->update([
            'created_at' => $yesterday,
            'updated_at' => $yesterday,
        ]);

        $todayTransaction = Transaction::query()->create([
            'invoice_number' => 'INV-'.now()->format('Ymd').'-0001',
            'user_id' => $cashier->id,
            'subtotal' => $product->price,
            'discount' => 0,
            'tax' => 0,
            'grand_total' => $product->price,
            'payment_method' => 'qris',
            'amount_paid' => $product->price,
            'change_amount' => 0,
            'status' => 'completed',
        ]);

        $cashierToken = $cashier->createToken('cashier-token')->plainTextToken;
        $this->withToken($cashierToken)
            ->getJson('/api/transactions')
            ->assertOk()
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.invoice_number', $todayTransaction->invoice_number);

        $this->app['auth']->forgetGuards();

        $ownerToken = $owner->createToken('owner-token')->plainTextToken;
        $this->withToken($ownerToken)
            ->getJson('/api/transactions')
            ->assertOk()
            ->assertJsonCount(2, 'data.data');

        $this->withToken($ownerToken)
            ->getJson('/api/transactions?search='.$yesterday->format('Ymd'))
            ->assertOk()
            ->assertJsonCount(1, 'data.data');

        $this->withToken($ownerToken)
            ->getJson("/api/transactions/{$todayTransaction->id}")
            ->assertOk()
            ->assertJsonPath('data.invoice_number', $todayTransaction->invoice_number)
            ->assertJsonStructure(['data' => ['id', 'invoice_number', 'items', 'user']]);
    }
}
