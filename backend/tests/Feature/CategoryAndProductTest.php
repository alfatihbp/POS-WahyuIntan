<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CategoryAndProductTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_and_cashier_can_list_categories_and_products_with_filters(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $cashierToken = $cashier->createToken('cashier-token')->plainTextToken;

        $this->withToken($cashierToken)
            ->getJson('/api/categories')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'slug', 'products_count'],
                ],
            ]);

        $minumanCategory = Category::query()->where('slug', 'minuman')->firstOrFail();
        Product::query()->firstOrFail()->update(['stock' => 2, 'is_active' => false]);

        $this->withToken($cashierToken)
            ->getJson('/api/products?search=Aqua')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.category.slug', 'minuman');

        $this->withToken($cashierToken)
            ->getJson("/api/products?category_id={$minumanCategory->id}")
            ->assertOk()
            ->assertJsonCount(3, 'data');

        $this->withToken($cashierToken)
            ->getJson('/api/products?status=low_stock')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->withToken($cashierToken)
            ->getJson('/api/products?status=active')
            ->assertOk()
            ->assertJsonCount(9, 'data');
    }

    public function test_cashier_cannot_mutate_categories_or_products(): void
    {
        $this->seed(DatabaseSeeder::class);

        $cashier = User::query()->where('email', 'kasir@wahyuintan.com')->firstOrFail();
        $cashierToken = $cashier->createToken('cashier-token')->plainTextToken;
        $product = Product::query()->firstOrFail();

        $this->withToken($cashierToken)
            ->postJson('/api/categories', ['name' => 'Alat Tulis'])
            ->assertStatus(403)
            ->assertJsonPath('success', false);

        $this->withToken($cashierToken)
            ->postJson('/api/products/'.$product->id.'/adjust-stock', [
                'type' => 'in',
                'quantity' => 5,
            ])
            ->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_owner_can_crud_categories_and_cannot_delete_non_empty_category(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $ownerToken = $owner->createToken('owner-token')->plainTextToken;

        $createResponse = $this->withToken($ownerToken)
            ->postJson('/api/categories', ['name' => 'Alat Tulis Kantor'])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.slug', 'alat-tulis-kantor');

        $categoryId = $createResponse->json('data.id');

        $this->withToken($ownerToken)
            ->putJson("/api/categories/{$categoryId}", ['name' => 'Perlengkapan Kantor'])
            ->assertOk()
            ->assertJsonPath('data.slug', 'perlengkapan-kantor');

        $nonEmptyCategory = Category::query()->where('slug', 'minuman')->firstOrFail();
        $this->withToken($ownerToken)
            ->deleteJson("/api/categories/{$nonEmptyCategory->id}")
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->withToken($ownerToken)
            ->deleteJson("/api/categories/{$categoryId}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('categories', ['id' => $categoryId]);
    }

    public function test_owner_can_create_update_replace_image_and_delete_product(): void
    {
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $ownerToken = $owner->createToken('owner-token')->plainTextToken;
        $category = Category::query()->firstOrFail();

        $firstImage = UploadedFile::fake()->image('snack-1.jpg', 300, 300);

        $createResponse = $this->withToken($ownerToken)
            ->post('/api/products', [
                'category_id' => $category->id,
                'sku' => 'WI-NEW-001',
                'name' => 'Keripik Singkong Balado',
                'price' => 15000,
                'cost_price' => 11000,
                'stock' => 20,
                'is_active' => '1',
                'image' => $firstImage,
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.sku', 'WI-NEW-001');

        $productId = $createResponse->json('data.id');
        $firstImagePath = $this->extractPublicPath($createResponse->json('data.image_url'));
        Storage::disk('public')->assertExists($firstImagePath);

        $secondImage = UploadedFile::fake()->image('snack-2.webp', 300, 300);

        $updateResponse = $this->withToken($ownerToken)
            ->post("/api/products/{$productId}", [
                'category_id' => $category->id,
                'sku' => 'WI-NEW-001',
                'name' => 'Keripik Singkong Pedas',
                'price' => 16000,
                'cost_price' => 11500,
                'stock' => 25,
                'is_active' => 'true',
                'image' => $secondImage,
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Keripik Singkong Pedas');

        $secondImagePath = $this->extractPublicPath($updateResponse->json('data.image_url'));
        Storage::disk('public')->assertMissing($firstImagePath);
        Storage::disk('public')->assertExists($secondImagePath);

        $this->withToken($ownerToken)
            ->deleteJson("/api/products/{$productId}")
            ->assertOk()
            ->assertJsonPath('success', true);

        Storage::disk('public')->assertMissing($secondImagePath);
        $this->assertDatabaseMissing('products', ['id' => $productId]);
    }

    public function test_owner_can_adjust_stock_and_delete_deactivates_product_with_history(): void
    {
        $this->seed(DatabaseSeeder::class);

        $owner = User::query()->where('email', 'owner@wahyuintan.com')->firstOrFail();
        $ownerToken = $owner->createToken('owner-token')->plainTextToken;
        $product = Product::query()->firstOrFail();
        $initialStock = $product->stock;

        $this->withToken($ownerToken)
            ->postJson("/api/products/{$product->id}/adjust-stock", [
                'type' => 'in',
                'quantity' => 10,
                'note' => 'Restok supplier',
            ])
            ->assertOk()
            ->assertJsonPath('data.product.stock', $initialStock + 10);

        $this->withToken($ownerToken)
            ->postJson("/api/products/{$product->id}/adjust-stock", [
                'type' => 'out',
                'quantity' => 5,
                'note' => 'Barang rusak',
            ])
            ->assertOk()
            ->assertJsonPath('data.product.stock', $initialStock + 5);

        $this->withToken($ownerToken)
            ->postJson("/api/products/{$product->id}/adjust-stock", [
                'type' => 'out',
                'quantity' => 9999,
                'note' => 'Terlalu besar',
            ])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->withToken($ownerToken)
            ->postJson("/api/products/{$product->id}/adjust-stock", [
                'type' => 'adjustment',
                'quantity' => 12,
                'note' => 'Stok opname bulanan',
            ])
            ->assertOk()
            ->assertJsonPath('data.product.stock', 12)
            ->assertJsonPath('data.mutation.type', 'adjustment');

        $this->assertDatabaseCount('stock_mutations', 3);

        $this->withToken($ownerToken)
            ->deleteJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'is_active' => false,
        ]);
    }

    private function extractPublicPath(string $url): string
    {
        $path = (string) parse_url($url, PHP_URL_PATH);

        return ltrim(str_replace('/storage/', '', $path), '/');
    }
}
