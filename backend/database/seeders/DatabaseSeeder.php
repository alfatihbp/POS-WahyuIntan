<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::query()->updateOrCreate(
            ['email' => 'owner@wahyuintan.com'],
            [
                'name' => 'Owner Wahyu Intan',
                'password' => 'password123',
                'role' => 'owner',
                'is_active' => true,
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'kasir@wahyuintan.com'],
            [
                'name' => 'Kasir Wahyu Intan',
                'password' => 'password123',
                'role' => 'cashier',
                'is_active' => true,
            ]
        );

        $categoriesData = [
            'Makanan & Snack',
            'Minuman',
            'Kebutuhan Harian',
        ];

        $categories = [];
        foreach ($categoriesData as $categoryName) {
            $slug = Str::slug($categoryName);
            $categories[$slug] = Category::query()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $categoryName]
            );
        }

        $products = [
            [
                'category_slug' => 'makanan-snack',
                'sku' => 'WI-MKN-001',
                'name' => 'Indomie Goreng Original',
                'price' => 3500,
                'cost_price' => 2800,
                'stock' => 120,
            ],
            [
                'category_slug' => 'makanan-snack',
                'sku' => 'WI-MKN-002',
                'name' => 'Chitato Sapi Panggang 68g',
                'price' => 11500,
                'cost_price' => 9200,
                'stock' => 45,
            ],
            [
                'category_slug' => 'makanan-snack',
                'sku' => 'WI-MKN-003',
                'name' => 'Biskuit Roma Kelapa 300g',
                'price' => 12000,
                'cost_price' => 9800,
                'stock' => 36,
            ],
            [
                'category_slug' => 'makanan-snack',
                'sku' => 'WI-MKN-004',
                'name' => 'Sari Roti Tawar Kupas',
                'price' => 16500,
                'cost_price' => 13500,
                'stock' => 18,
            ],
            [
                'category_slug' => 'minuman',
                'sku' => 'WI-MNM-001',
                'name' => 'Aqua Air Mineral 600ml',
                'price' => 4000,
                'cost_price' => 2700,
                'stock' => 96,
            ],
            [
                'category_slug' => 'minuman',
                'sku' => 'WI-MNM-002',
                'name' => 'Teh Botol Sosro 450ml',
                'price' => 6000,
                'cost_price' => 4500,
                'stock' => 60,
            ],
            [
                'category_slug' => 'minuman',
                'sku' => 'WI-MNM-003',
                'name' => 'Kopi Kapal Api Special 165g',
                'price' => 17000,
                'cost_price' => 14200,
                'stock' => 30,
            ],
            [
                'category_slug' => 'kebutuhan-harian',
                'sku' => 'WI-KBH-001',
                'name' => 'Minyak Goreng Bimoli 1L',
                'price' => 21000,
                'cost_price' => 18200,
                'stock' => 40,
            ],
            [
                'category_slug' => 'kebutuhan-harian',
                'sku' => 'WI-KBH-002',
                'name' => 'Gula Pasir Gulaku 1kg',
                'price' => 18500,
                'cost_price' => 16000,
                'stock' => 50,
            ],
            [
                'category_slug' => 'kebutuhan-harian',
                'sku' => 'WI-KBH-003',
                'name' => 'Sabun Lifebuoy Total 10 400ml',
                'price' => 24500,
                'cost_price' => 20500,
                'stock' => 25,
            ],
        ];

        foreach ($products as $product) {
            Product::query()->updateOrCreate(
                ['sku' => $product['sku']],
                [
                    'category_id' => $categories[$product['category_slug']]->id,
                    'name' => $product['name'],
                    'price' => $product['price'],
                    'cost_price' => $product['cost_price'],
                    'stock' => $product['stock'],
                    'image_url' => null,
                    'is_active' => true,
                ]
            );
        }

        StoreSetting::query()->firstOrCreate(
            [],
            [
                'store_name' => 'POS Wahyu Intan',
                'address' => null,
                'phone' => null,
                'receipt_footer' => 'Terima kasih telah berbelanja!',
                'tax_percentage' => 0,
                'logo_url' => null,
            ]
        );
    }
}
