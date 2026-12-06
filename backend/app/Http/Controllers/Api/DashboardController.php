<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Transaction;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /**
     * Return remote monitoring dashboard metrics, chart series, alerts, and live feed.
     */
    public function index(Request $request): JsonResponse
    {
        [$start, $end, $groupByHour, $rangeLabel] = $this->resolveDateRange($request);

        $completedQuery = Transaction::query()
            ->where('status', 'completed')
            ->whereBetween('created_at', [$start, $end]);

        $totalRevenue = (int) (clone $completedQuery)->sum('grand_total');
        $totalTransactions = (int) (clone $completedQuery)->count();
        $totalDiscount = (int) (clone $completedQuery)->sum('discount');

        $grossProfit = (int) DB::table('transaction_items')
            ->join('transactions', 'transactions.id', '=', 'transaction_items.transaction_id')
            ->join('products', 'products.id', '=', 'transaction_items.product_id')
            ->where('transactions.status', 'completed')
            ->whereBetween('transactions.created_at', [$start, $end])
            ->selectRaw('COALESCE(SUM((transaction_items.price - products.cost_price) * transaction_items.quantity), 0) as gross_profit')
            ->value('gross_profit');

        $estimatedProfit = $grossProfit - $totalDiscount;
        $averageOrderValue = $totalTransactions > 0
            ? (int) round($totalRevenue / $totalTransactions)
            : 0;

        $completedTransactions = (clone $completedQuery)
            ->select(['id', 'grand_total', 'created_at'])
            ->get();

        $salesChart = $this->buildSalesChart($completedTransactions, $start, $end, $groupByHour);

        $topProducts = DB::table('transaction_items')
            ->join('transactions', 'transactions.id', '=', 'transaction_items.transaction_id')
            ->leftJoin('products', 'products.id', '=', 'transaction_items.product_id')
            ->where('transactions.status', 'completed')
            ->whereBetween('transactions.created_at', [$start, $end])
            ->groupBy(
                'transaction_items.product_id',
                'transaction_items.product_name',
                'products.sku',
                'products.stock'
            )
            ->selectRaw('
                transaction_items.product_id,
                transaction_items.product_name,
                products.sku,
                products.stock,
                SUM(transaction_items.quantity) as total_quantity,
                SUM(transaction_items.subtotal) as total_revenue
            ')
            ->orderByDesc('total_quantity')
            ->limit(5)
            ->get()
            ->map(fn (object $row): array => [
                'product_id' => (int) $row->product_id,
                'product_name' => $row->product_name,
                'sku' => $row->sku,
                'stock' => $row->stock !== null ? (int) $row->stock : null,
                'total_quantity' => (int) $row->total_quantity,
                'total_revenue' => (int) $row->total_revenue,
            ])
            ->values();

        $lowStockAlerts = Product::query()
            ->with('category:id,name,slug')
            ->where('is_active', true)
            ->where('stock', '<=', 5)
            ->orderBy('stock')
            ->orderBy('name')
            ->get();

        $recentTransactions = Transaction::query()
            ->with(['user:id,name,email,role', 'items'])
            ->orderByDesc('id')
            ->limit(10)
            ->get();

        return $this->successResponse([
            'range' => $rangeLabel,
            'period' => [
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
                'group_by' => $groupByHour ? 'hour' : 'day',
            ],
            'kpi' => [
                'total_revenue' => $totalRevenue,
                'estimated_profit' => $estimatedProfit,
                'total_transactions' => $totalTransactions,
                'average_order_value' => $averageOrderValue,
            ],
            'sales_chart' => $salesChart,
            'top_products' => $topProducts,
            'low_stock_alerts' => $lowStockAlerts,
            'recent_transactions' => $recentTransactions,
        ], 'Dashboard data retrieved successfully.');
    }

    /**
     * Resolve start/end Carbon boundaries and chart granularity from request query parameters.
     *
     * @return array{0: Carbon, 1: Carbon, 2: bool, 3: string}
     */
    private function resolveDateRange(Request $request): array
    {
        $startDate = trim((string) $request->query('start_date', ''));
        $endDate = trim((string) $request->query('end_date', ''));

        if ($startDate !== '' && $endDate !== '') {
            $start = Carbon::parse($startDate)->startOfDay();
            $end = Carbon::parse($endDate)->endOfDay();

            if ($start->greaterThan($end)) {
                [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
            }

            $isSingleDay = $start->toDateString() === $end->toDateString();

            return [$start, $end, $isSingleDay, 'custom'];
        }

        $range = (string) $request->query('range', 'today');

        return match ($range) {
            '7days' => [
                now()->subDays(6)->startOfDay(),
                now()->endOfDay(),
                false,
                '7days',
            ],
            '30days' => [
                now()->subDays(29)->startOfDay(),
                now()->endOfDay(),
                false,
                '30days',
            ],
            default => [
                now()->startOfDay(),
                now()->endOfDay(),
                true,
                'today',
            ],
        };
    }

    /**
     * Group completed transactions into zero-filled hourly or daily chart buckets.
     *
     * @param  Collection<int, Transaction>  $transactions
     * @return array<int, array{date: string, revenue: int, transactions_count: int}>
     */
    private function buildSalesChart($transactions, Carbon $start, Carbon $end, bool $groupByHour): array
    {
        $buckets = [];

        if ($groupByHour) {
            for ($hour = 0; $hour < 24; $hour++) {
                $label = sprintf('%02d:00', $hour);
                $buckets[$label] = [
                    'date' => $label,
                    'revenue' => 0,
                    'transactions_count' => 0,
                ];
            }

            foreach ($transactions as $transaction) {
                $label = $transaction->created_at?->format('H:00') ?? '00:00';
                if (isset($buckets[$label])) {
                    $buckets[$label]['revenue'] += (int) $transaction->grand_total;
                    $buckets[$label]['transactions_count']++;
                }
            }

            return array_values($buckets);
        }

        $period = CarbonPeriod::create($start->copy()->startOfDay(), $end->copy()->startOfDay());
        foreach ($period as $day) {
            $key = $day->format('Y-m-d');
            $buckets[$key] = [
                'date' => $key,
                'revenue' => 0,
                'transactions_count' => 0,
            ];
        }

        foreach ($transactions as $transaction) {
            $key = $transaction->created_at?->format('Y-m-d');
            if ($key !== null && isset($buckets[$key])) {
                $buckets[$key]['revenue'] += (int) $transaction->grand_total;
                $buckets[$key]['transactions_count']++;
            }
        }

        return array_values($buckets);
    }
}
