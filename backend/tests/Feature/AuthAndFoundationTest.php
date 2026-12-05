<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\StockMutation;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class AuthAndFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_populates_users_categories_and_products(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->first();
        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->first();

        $this->assertNotNull($owner);
        $this->assertSame('owner', $owner->role);
        $this->assertTrue($owner->is_active);

        $this->assertNotNull($cashier);
        $this->assertSame('cashier', $cashier->role);
        $this->assertTrue($cashier->is_active);

        $this->assertSame(3, Category::query()->count());
        $this->assertSame(10, Product::query()->count());

        $product = Product::query()->first();
        $this->assertInstanceOf(Category::class, $product->category);
    }

    public function test_eloquent_relationships_and_cascade_delete_work(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $product = Product::query()->firstOrFail();

        $transaction = Transaction::query()->create([
            'invoice_number' => 'INV-20261206-0001',
            'user_id' => $cashier->id,
            'subtotal' => $product->price * 2,
            'discount' => 0,
            'tax' => 0,
            'grand_total' => $product->price * 2,
            'payment_method' => 'cash',
            'amount_paid' => $product->price * 2,
            'change_amount' => 0,
            'status' => 'completed',
        ]);

        $item = TransactionItem::query()->create([
            'transaction_id' => $transaction->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'price' => $product->price,
            'quantity' => 2,
            'subtotal' => $product->price * 2,
        ]);

        $mutation = StockMutation::query()->create([
            'product_id' => $product->id,
            'user_id' => $cashier->id,
            'type' => 'out',
            'quantity' => 2,
            'note' => 'Penjualan kasir',
        ]);

        $this->assertSame($cashier->id, $transaction->user->id);
        $this->assertCount(1, $transaction->items);
        $this->assertSame($transaction->id, $item->transaction->id);
        $this->assertSame($product->id, $item->product->id);
        $this->assertCount(1, $cashier->transactions);
        $this->assertCount(1, $cashier->stockMutations);
        $this->assertCount(1, $product->transactionItems);
        $this->assertCount(1, $product->stockMutations);
        $this->assertSame($product->id, $mutation->product->id);
        $this->assertSame($cashier->id, $mutation->user->id);

        $transaction->delete();
        $this->assertDatabaseMissing('transaction_items', ['id' => $item->id]);
    }

    public function test_user_can_login_fetch_me_and_logout_with_sanctum(): void
    {
        $this->seed(DatabaseSeeder::class);

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'owner@wahyuintan.com',
            'password' => 'password123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    'token',
                    'token_type',
                    'user' => ['id', 'name', 'email', 'role', 'is_active'],
                ],
            ])
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'owner');

        $token = $loginResponse->json('data.token');

        $this->withToken($token)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.email', 'owner@wahyuintan.com')
            ->assertJsonPath('data.role', 'owner');

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data', null);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_fails_for_invalid_credentials_or_inactive_user(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->postJson('/api/login', [
            'email' => 'owner@wahyuintan.com',
            'password' => 'wrong-password',
        ])
            ->assertStatus(401)
            ->assertJsonPath('success', false)
            ->assertJsonPath('data', null);

        User::query()->where('email', 'kasir@wahyuintan.com')->update(['is_active' => false]);

        $this->postJson('/api/login', [
            'email' => 'kasir@wahyuintan.com',
            'password' => 'password123',
        ])
            ->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_unauthenticated_me_returns_standardized_json(): void
    {
        $this->getJson('/api/me')
            ->assertStatus(401)
            ->assertJsonPath('success', false)
            ->assertJsonPath('data', null);
    }

    public function test_role_middleware_enforces_user_roles(): void
    {
        Route::middleware(['auth:sanctum', 'role:owner'])->get('/api/_test-owner-only', function () {
            return response()->json(['success' => true, 'message' => 'OK', 'data' => null]);
        });

        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();

        $cashierToken = $cashier->createToken('test')->plainTextToken;
        $ownerToken = $owner->createToken('test')->plainTextToken;

        $this->withToken($cashierToken)
            ->getJson('/api/_test-owner-only')
            ->assertStatus(403)
            ->assertJsonPath('success', false);

        $this->app['auth']->forgetGuards();

        $this->withToken($ownerToken)
            ->getJson('/api/_test-owner-only')
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_cors_allows_localhost_4200_with_credentials(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:4200',
            'Access-Control-Request-Method' => 'POST',
        ])->options('/api/login');

        $response->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:4200')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
    }
}
