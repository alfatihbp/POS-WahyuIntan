<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\StockMutation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    /**
     * List products with optional search, category, and status filters.
     */
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $categoryId = $request->query('category_id');
        $status = (string) $request->query('status', 'all');

        $products = Product::query()
            ->with('category')
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('name', 'like', "%{$search}%")
                        ->orWhere('sku', 'like', "%{$search}%");
                });
            })
            ->when($categoryId !== null && $categoryId !== '', function ($query) use ($categoryId): void {
                $query->where('category_id', (int) $categoryId);
            })
            ->when($status === 'active', fn ($query) => $query->where('is_active', true))
            ->when($status === 'low_stock', fn ($query) => $query->where('stock', '<', 5))
            ->orderByDesc('id')
            ->get();

        return $this->successResponse($products, 'Products retrieved successfully.');
    }

    /**
     * Store a newly created product and optional image upload.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateProductPayload($request);

        $imageUrl = null;
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('products', 'public');
            $imageUrl = Storage::disk('public')->url($path);
        }

        $product = Product::query()->create([
            'category_id' => $validated['category_id'],
            'sku' => trim($validated['sku']),
            'name' => trim($validated['name']),
            'price' => $validated['price'],
            'cost_price' => $validated['cost_price'],
            'stock' => $validated['stock'] ?? 0,
            'image_url' => $imageUrl,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return $this->successResponse(
            $product->load('category'),
            'Product created successfully.',
            201
        );
    }

    /**
     * Update an existing product and replace its image if a new one is uploaded.
     */
    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $this->validateProductPayload($request, $product->id);

        $imageUrl = $product->image_url;
        if ($request->hasFile('image')) {
            $this->deleteStoredImage($product->image_url);
            $path = $request->file('image')->store('products', 'public');
            $imageUrl = Storage::disk('public')->url($path);
        }

        $product->update([
            'category_id' => $validated['category_id'],
            'sku' => trim($validated['sku']),
            'name' => trim($validated['name']),
            'price' => $validated['price'],
            'cost_price' => $validated['cost_price'],
            'stock' => $validated['stock'] ?? $product->stock,
            'image_url' => $imageUrl,
            'is_active' => $validated['is_active'] ?? $product->is_active,
        ]);

        return $this->successResponse(
            $product->fresh('category'),
            'Product updated successfully.'
        );
    }

    /**
     * Delete a product, or deactivate it if it has historical transactions or stock mutations.
     */
    public function destroy(Product $product): JsonResponse
    {
        if ($product->transactionItems()->exists() || $product->stockMutations()->exists()) {
            $product->update(['is_active' => false]);

            return $this->successResponse(
                $product->fresh('category'),
                'Product has transaction or stock history and has been deactivated.'
            );
        }

        $this->deleteStoredImage($product->image_url);
        $product->delete();

        return $this->successResponse(null, 'Product deleted successfully.');
    }

    /**
     * Adjust product stock inside a database transaction and record a stock mutation.
     */
    public function adjustStock(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in(['in', 'out', 'adjustment'])],
            'quantity' => ['required', 'integer', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $type = $validated['type'];
        $quantity = (int) $validated['quantity'];

        if (in_array($type, ['in', 'out'], true) && $quantity < 1) {
            return $this->errorResponse(
                'Quantity must be at least 1 for stock in or stock out.',
                422
            );
        }

        $result = DB::transaction(function () use ($request, $product, $type, $quantity, $validated): ?array {
            $lockedProduct = Product::query()->lockForUpdate()->findOrFail($product->id);
            $previousStock = $lockedProduct->stock;

            if ($type === 'out' && $previousStock < $quantity) {
                return null;
            }

            $newStock = match ($type) {
                'in' => $previousStock + $quantity,
                'out' => $previousStock - $quantity,
                'adjustment' => $quantity,
            };

            $mutationQuantity = match ($type) {
                'in' => $quantity,
                'out' => $quantity,
                'adjustment' => $newStock - $previousStock,
            };

            $lockedProduct->update(['stock' => $newStock]);

            $mutation = StockMutation::query()->create([
                'product_id' => $lockedProduct->id,
                'user_id' => $request->user()->id,
                'type' => $type,
                'quantity' => $mutationQuantity,
                'note' => isset($validated['note']) && trim($validated['note']) !== ''
                    ? trim($validated['note'])
                    : null,
            ]);

            return [
                'product' => $lockedProduct->fresh('category'),
                'mutation' => $mutation,
            ];
        });

        if ($result === null) {
            return $this->errorResponse('Insufficient product stock for outgoing adjustment.', 422);
        }

        return $this->successResponse($result, 'Stock adjusted successfully.');
    }

    /**
     * Validate product input consistently for create and update requests.
     *
     * @return array<string, mixed>
     */
    private function validateProductPayload(Request $request, ?int $ignoreProductId = null): array
    {
        if ($request->has('is_active') && is_string($request->input('is_active'))) {
            $normalized = filter_var(
                $request->input('is_active'),
                FILTER_VALIDATE_BOOLEAN,
                FILTER_NULL_ON_FAILURE
            );

            if ($normalized !== null) {
                $request->merge(['is_active' => $normalized]);
            }
        }

        return $request->validate([
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')],
            'sku' => [
                'required',
                'string',
                'max:100',
                Rule::unique('products', 'sku')->ignore($ignoreProductId),
            ],
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'integer', 'min:0'],
            'cost_price' => ['required', 'integer', 'min:0'],
            'stock' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);
    }

    /**
     * Delete a previously stored public product image if it belongs to public storage.
     */
    private function deleteStoredImage(?string $imageUrl): void
    {
        if (! $imageUrl) {
            return;
        }

        $parsedPath = parse_url($imageUrl, PHP_URL_PATH);
        if (! is_string($parsedPath)) {
            return;
        }

        $prefix = '/storage/';
        $position = strpos($parsedPath, $prefix);
        if ($position === false) {
            return;
        }

        $relativePath = substr($parsedPath, $position + strlen($prefix));
        if ($relativePath !== '' && Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }
}
