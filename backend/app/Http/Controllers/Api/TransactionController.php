<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashierShift;
use App\Models\Product;
use App\Models\StockMutation;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TransactionController extends Controller
{
    /**
     * List transactions with pagination, date filter, and invoice search.
     * Cashiers only see transactions from today.
     */
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $date = trim((string) $request->query('date', ''));
        $startDate = trim((string) $request->query('start_date', ''));
        $endDate = trim((string) $request->query('end_date', ''));
        $perPage = min(max((int) $request->query('per_page', 15), 1), 100);

        $query = Transaction::query()
            ->with(['user:id,name,email,role', 'items'])
            ->when($request->user()->role === 'cashier', function ($q): void {
                $q->whereDate('created_at', now()->toDateString());
            })
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('invoice_number', 'like', "%{$search}%");
            })
            ->when($date !== '', function ($q) use ($date): void {
                $q->whereDate('created_at', $date);
            })
            ->when($startDate !== '', function ($q) use ($startDate): void {
                $q->whereDate('created_at', '>=', $startDate);
            })
            ->when($endDate !== '', function ($q) use ($endDate): void {
                $q->whereDate('created_at', '<=', $endDate);
            })
            ->orderByDesc('id');

        $transactions = $query->paginate($perPage);

        return $this->successResponse($transactions, 'Transactions retrieved successfully.');
    }

    /**
     * Show a single transaction with items and cashier details for receipt re-printing.
     */
    public function show(Transaction $transaction): JsonResponse
    {
        $transaction->load(['items', 'user:id,name,email,role']);

        return $this->successResponse($transaction, 'Transaction retrieved successfully.');
    }

    /**
     * Create a new POS transaction inside a database transaction with row locks.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'discount' => ['nullable', 'integer', 'min:0'],
            'tax' => ['nullable', 'integer', 'min:0'],
            'payment_method' => ['required', Rule::in(['cash', 'qris', 'transfer'])],
            'amount_paid' => ['required', 'integer', 'min:0'],
        ]);

        $aggregatedQuantities = [];
        foreach ($validated['items'] as $item) {
            $productId = (int) $item['product_id'];
            $aggregatedQuantities[$productId] = ($aggregatedQuantities[$productId] ?? 0) + (int) $item['quantity'];
        }
        ksort($aggregatedQuantities);

        $discount = (int) ($validated['discount'] ?? 0);
        $tax = (int) ($validated['tax'] ?? 0);
        $paymentMethod = (string) $validated['payment_method'];
        $amountPaid = (int) $validated['amount_paid'];
        $userId = $request->user()->id;

        $transaction = DB::transaction(function () use (
            $aggregatedQuantities,
            $discount,
            $tax,
            $paymentMethod,
            $amountPaid,
            $userId
        ): Transaction {
            $subtotal = 0;
            $preparedItems = [];

            foreach ($aggregatedQuantities as $productId => $quantity) {
                $product = Product::query()
                    ->where('id', $productId)
                    ->lockForUpdate()
                    ->first();

                if (! $product || ! $product->is_active) {
                    $productLabel = $product ? $product->name : "#{$productId}";
                    throw new HttpResponseException(
                        $this->errorResponse("Produk {$productLabel} tidak aktif atau tidak ditemukan.", 422)
                    );
                }

                if ($product->stock < $quantity) {
                    throw new HttpResponseException(
                        $this->errorResponse(
                            "Stok produk {$product->name} tidak mencukupi (tersedia: {$product->stock}).",
                            422
                        )
                    );
                }

                $lineSubtotal = $product->price * $quantity;
                $subtotal += $lineSubtotal;

                $preparedItems[] = [
                    'product' => $product,
                    'quantity' => $quantity,
                    'subtotal' => $lineSubtotal,
                ];
            }

            if ($discount > $subtotal) {
                throw new HttpResponseException(
                    $this->errorResponse('Diskon tidak boleh melebihi subtotal transaksi.', 422)
                );
            }

            $grandTotal = max(0, $subtotal - $discount + $tax);

            if ($amountPaid < $grandTotal) {
                throw new HttpResponseException(
                    $this->errorResponse('Nominal pembayaran kurang dari total tagihan.', 422)
                );
            }

            $changeAmount = $paymentMethod === 'cash' ? ($amountPaid - $grandTotal) : 0;
            $invoiceNumber = $this->generateInvoiceNumber();
            $activeShift = CashierShift::query()
                ->where('user_id', $userId)
                ->where('status', 'open')
                ->latest('id')
                ->first();

            $createdTransaction = Transaction::query()->create([
                'invoice_number' => $invoiceNumber,
                'user_id' => $userId,
                'shift_id' => $activeShift?->id,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'grand_total' => $grandTotal,
                'payment_method' => $paymentMethod,
                'amount_paid' => $amountPaid,
                'change_amount' => $changeAmount,
                'status' => 'completed',
            ]);

            foreach ($preparedItems as $preparedItem) {
                /** @var Product $product */
                $product = $preparedItem['product'];
                $quantity = $preparedItem['quantity'];

                TransactionItem::query()->create([
                    'transaction_id' => $createdTransaction->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'price' => $product->price,
                    'quantity' => $quantity,
                    'subtotal' => $preparedItem['subtotal'],
                ]);

                $product->update([
                    'stock' => $product->stock - $quantity,
                ]);

                StockMutation::query()->create([
                    'product_id' => $product->id,
                    'user_id' => $userId,
                    'type' => 'out',
                    'quantity' => $quantity,
                    'note' => 'Penjualan '.$invoiceNumber,
                ]);
            }

            return $createdTransaction->load(['items', 'user:id,name,email,role']);
        });

        return $this->successResponse($transaction, 'Transaction completed successfully.', 201);
    }

    /**
     * Void a completed transaction inside a DB transaction and restore product stock.
     */
    public function void(Request $request, Transaction $transaction): JsonResponse
    {
        $userId = $request->user()->id;

        $voidedTransaction = DB::transaction(function () use ($transaction, $userId): Transaction {
            $lockedTransaction = Transaction::query()
                ->with('items')
                ->where('id', $transaction->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedTransaction->status === 'void') {
                throw new HttpResponseException(
                    $this->errorResponse('Transaksi ini sudah berstatus void.', 422)
                );
            }

            $lockedTransaction->update(['status' => 'void']);

            $items = $lockedTransaction->items->sortBy('product_id');
            foreach ($items as $item) {
                $product = Product::query()
                    ->where('id', $item->product_id)
                    ->lockForUpdate()
                    ->first();

                if ($product) {
                    $product->update([
                        'stock' => $product->stock + $item->quantity,
                    ]);
                }

                StockMutation::query()->create([
                    'product_id' => $item->product_id,
                    'user_id' => $userId,
                    'type' => 'in',
                    'quantity' => $item->quantity,
                    'note' => 'Void '.$lockedTransaction->invoice_number,
                ]);
            }

            return $lockedTransaction->fresh(['items', 'user:id,name,email,role']);
        });

        return $this->successResponse($voidedTransaction, 'Transaction voided successfully.');
    }

    /**
     * Export sales transactions as a downloadable CSV report.
     */
    public function export(Request $request): StreamedResponse
    {
        $startDate = trim((string) $request->query('start_date', ''));
        $endDate = trim((string) $request->query('end_date', ''));
        $search = trim((string) $request->query('search', ''));

        $transactions = Transaction::query()
            ->with('user:id,name')
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('invoice_number', 'like', "%{$search}%");
            })
            ->when($startDate !== '', function ($q) use ($startDate): void {
                $q->whereDate('created_at', '>=', $startDate);
            })
            ->when($endDate !== '', function ($q) use ($endDate): void {
                $q->whereDate('created_at', '<=', $endDate);
            })
            ->orderByDesc('id')
            ->get();

        $filename = 'laporan-transaksi-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($transactions): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, [
                'Invoice',
                'Tanggal',
                'Kasir',
                'Metode Bayar',
                'Subtotal',
                'Diskon',
                'Grand Total',
                'Status',
            ]);

            foreach ($transactions as $transaction) {
                fputcsv($handle, [
                    $transaction->invoice_number,
                    $transaction->created_at?->format('Y-m-d H:i:s') ?? '',
                    $transaction->user?->name ?? '-',
                    strtoupper($transaction->payment_method),
                    $transaction->subtotal,
                    $transaction->discount,
                    $transaction->grand_total,
                    $transaction->status,
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Generate a sequential daily invoice number formatted as INV-YYYYMMDD-XXXX.
     */
    private function generateInvoiceNumber(): string
    {
        $datePrefix = now()->format('Ymd');
        $prefix = "INV-{$datePrefix}-";

        $latest = Transaction::query()
            ->where('invoice_number', 'like', "{$prefix}%")
            ->lockForUpdate()
            ->orderByDesc('id')
            ->first();

        $nextSequence = 1;
        if ($latest) {
            $lastSegment = substr($latest->invoice_number, strlen($prefix));
            if (is_numeric($lastSegment)) {
                $nextSequence = ((int) $lastSegment) + 1;
            }
        }

        return $prefix.str_pad((string) $nextSequence, 4, '0', STR_PAD_LEFT);
    }
}
