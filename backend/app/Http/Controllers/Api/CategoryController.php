<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    /**
     * List all categories with product counts.
     */
    public function index(): JsonResponse
    {
        $categories = Category::query()
            ->withCount('products')
            ->orderBy('name')
            ->get();

        return $this->successResponse($categories, 'Categories retrieved successfully.');
    }

    /**
     * Create a new category with an auto-generated unique slug.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('categories', 'name')],
        ]);

        $category = Category::query()->create([
            'name' => trim($validated['name']),
            'slug' => $this->generateUniqueSlug($validated['name']),
        ]);

        return $this->successResponse(
            $category->loadCount('products'),
            'Category created successfully.',
            201
        );
    }

    /**
     * Update an existing category and regenerate its slug.
     */
    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('categories', 'name')->ignore($category->id),
            ],
        ]);

        $category->update([
            'name' => trim($validated['name']),
            'slug' => $this->generateUniqueSlug($validated['name'], $category->id),
        ]);

        return $this->successResponse(
            $category->fresh()->loadCount('products'),
            'Category updated successfully.'
        );
    }

    /**
     * Delete a category if it has no associated products.
     */
    public function destroy(Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            return $this->errorResponse(
                'Cannot delete category because it still has associated products.',
                422
            );
        }

        $category->delete();

        return $this->successResponse(null, 'Category deleted successfully.');
    }

    /**
     * Generate a unique slug for the given category name.
     */
    private function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug($name);
        if ($baseSlug === '') {
            $baseSlug = 'category';
        }

        $slug = $baseSlug;
        $counter = 2;

        while (
            Category::query()
                ->where('slug', $slug)
                ->when($ignoreId !== null, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
