<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashierShift;
use App\Models\Transaction;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShiftController extends Controller
{
    /**
     * Return the authenticated user's currently open shift with live sales summary.
     */
    public function current(Request $request): JsonResponse
    {
        $shift = CashierShift::query()
            ->with('user:id,name,email,role')
            ->where('user_id', $request->user()->id)
            ->where('status', 'open')
            ->latest('id')
            ->first();

        if (! $shift) {
            return $this->successResponse(null, 'No active shift found.');
        }

        return $this->successResponse([
            'shift' => $shift,
            'summary' => $this->buildShiftSummary($shift),
        ], 'Active shift retrieved successfully.');
    }

    /**
     * Open a new cashier shift with starting drawer cash.
     */
    public function open(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'starting_cash' => ['required', 'integer', 'min:0'],
        ]);

        $userId = $request->user()->id;

        $shift = DB::transaction(function () use ($userId, $validated): CashierShift {
            $hasOpenShift = CashierShift::query()
                ->where('user_id', $userId)
                ->where('status', 'open')
                ->lockForUpdate()
                ->exists();

            if ($hasOpenShift) {
                throw new HttpResponseException(
                    $this->errorResponse('Anda masih memiliki shift kasir yang sedang aktif.', 422)
                );
            }

            return CashierShift::query()->create([
                'user_id' => $userId,
                'opened_at' => now(),
                'starting_cash' => (int) $validated['starting_cash'],
                'status' => 'open',
            ]);
        });

        $shift->load('user:id,name,email,role');

        return $this->successResponse([
            'shift' => $shift,
            'summary' => $this->buildShiftSummary($shift),
        ], 'Shift opened successfully.', 201);
    }

    /**
     * Close the authenticated user's active shift and calculate expected/difference cash.
     */
    public function close(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'actual_cash' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $userId = $request->user()->id;

        $closedShift = DB::transaction(function () use ($userId, $validated): CashierShift {
            $shift = CashierShift::query()
                ->where('user_id', $userId)
                ->where('status', 'open')
                ->lockForUpdate()
                ->latest('id')
                ->first();

            if (! $shift) {
                throw new HttpResponseException(
                    $this->errorResponse('Tidak ada shift aktif yang dapat ditutup.', 422)
                );
            }

            $cashSales = (int) Transaction::query()
                ->where('shift_id', $shift->id)
                ->where('status', 'completed')
                ->where('payment_method', 'cash')
                ->sum('grand_total');

            $expectedCash = $shift->starting_cash + $cashSales;
            $actualCash = (int) $validated['actual_cash'];
            $difference = $actualCash - $expectedCash;

            $shift->update([
                'closed_at' => now(),
                'expected_cash' => $expectedCash,
                'actual_cash' => $actualCash,
                'difference' => $difference,
                'notes' => isset($validated['notes']) && trim($validated['notes']) !== ''
                    ? trim($validated['notes'])
                    : null,
                'status' => 'closed',
            ]);

            return $shift->fresh('user:id,name,email,role');
        });

        return $this->successResponse($closedShift, 'Shift closed successfully.');
    }

    /**
     * List all cashier shifts with pagination and date/status/search filters for owners.
     */
    public function index(Request $request): JsonResponse
    {
        $startDate = trim((string) $request->query('start_date', ''));
        $endDate = trim((string) $request->query('end_date', ''));
        $status = trim((string) $request->query('status', 'all'));
        $search = trim((string) $request->query('search', ''));
        $perPage = min(max((int) $request->query('per_page', 15), 1), 100);

        $shifts = CashierShift::query()
            ->with('user:id,name,email,role')
            ->withCount([
                'transactions' => fn ($query) => $query->where('status', 'completed'),
            ])
            ->when($status !== '' && $status !== 'all', function ($query) use ($status): void {
                $query->where('status', $status);
            })
            ->when($startDate !== '', function ($query) use ($startDate): void {
                $query->whereDate('opened_at', '>=', $startDate);
            })
            ->when($endDate !== '', function ($query) use ($endDate): void {
                $query->whereDate('opened_at', '<=', $endDate);
            })
            ->when($search !== '', function ($query) use ($search): void {
                $query->whereHas('user', function ($userQuery) use ($search): void {
                    $userQuery->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('id')
            ->paginate($perPage);

        return $this->successResponse($shifts, 'Shifts retrieved successfully.');
    }

    /**
     * Build live sales summary metrics for an open shift.
     *
     * @return array<string, int>
     */
    private function buildShiftSummary(CashierShift $shift): array
    {
        $completedQuery = Transaction::query()
            ->where('shift_id', $shift->id)
            ->where('status', 'completed');

        $cashSales = (int) (clone $completedQuery)->where('payment_method', 'cash')->sum('grand_total');
        $qrisSales = (int) (clone $completedQuery)->where('payment_method', 'qris')->sum('grand_total');
        $transferSales = (int) (clone $completedQuery)->where('payment_method', 'transfer')->sum('grand_total');
        $nonCashSales = $qrisSales + $transferSales;
        $transactionsCount = (int) (clone $completedQuery)->count();

        return [
            'cash_sales' => $cashSales,
            'qris_sales' => $qrisSales,
            'transfer_sales' => $transferSales,
            'non_cash_sales' => $nonCashSales,
            'total_sales' => $cashSales + $nonCashSales,
            'transactions_count' => $transactionsCount,
            'expected_cash' => $shift->starting_cash + $cashSales,
        ];
    }
}
