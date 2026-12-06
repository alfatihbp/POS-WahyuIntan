<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CashierController extends Controller
{
    /**
     * List all cashier accounts.
     */
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $cashiers = User::query()
            ->where('role', 'cashier')
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('id')
            ->get(['id', 'name', 'email', 'role', 'is_active', 'created_at', 'updated_at']);

        return $this->successResponse($cashiers, 'Cashiers retrieved successfully.');
    }

    /**
     * Create a new cashier account.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:6'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $cashier = User::query()->create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'password' => $validated['password'],
            'role' => 'cashier',
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return $this->successResponse(
            $cashier->only(['id', 'name', 'email', 'role', 'is_active', 'created_at', 'updated_at']),
            'Cashier created successfully.',
            201
        );
    }

    /**
     * Update an existing cashier account (including toggling active status).
     */
    public function update(Request $request, User $cashier): JsonResponse
    {
        if ($cashier->role !== 'cashier') {
            return $this->errorResponse('Cashier account not found.', 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($cashier->id),
            ],
            'password' => ['nullable', 'string', 'min:6'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $updateData = [
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'is_active' => $validated['is_active'] ?? $cashier->is_active,
        ];

        if (isset($validated['password']) && $validated['password'] !== '') {
            $updateData['password'] = $validated['password'];
        }

        $cashier->update($updateData);

        return $this->successResponse(
            $cashier->fresh()->only(['id', 'name', 'email', 'role', 'is_active', 'created_at', 'updated_at']),
            'Cashier updated successfully.'
        );
    }

    /**
     * Delete a cashier account, or deactivate it if it has historical transactions or stock mutations.
     */
    public function destroy(User $cashier): JsonResponse
    {
        if ($cashier->role !== 'cashier') {
            return $this->errorResponse('Cashier account not found.', 404);
        }

        if ($cashier->transactions()->exists() || $cashier->stockMutations()->exists()) {
            $cashier->update(['is_active' => false]);

            return $this->successResponse(
                $cashier->fresh()->only(['id', 'name', 'email', 'role', 'is_active', 'created_at', 'updated_at']),
                'Cashier has transaction history and has been deactivated.'
            );
        }

        $cashier->delete();

        return $this->successResponse(null, 'Cashier deleted successfully.');
    }
}
