<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CashierController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ShiftController;
use App\Http\Controllers\Api\StoreSettingController;
use App\Http\Controllers\Api\TransactionController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::middleware('role:owner,cashier')->group(function (): void {
        Route::get('/categories', [CategoryController::class, 'index']);
        Route::get('/products', [ProductController::class, 'index']);
        Route::get('/settings', [StoreSettingController::class, 'show']);

        Route::get('/shifts/current', [ShiftController::class, 'current']);
        Route::post('/shifts/open', [ShiftController::class, 'open']);
        Route::post('/shifts/close', [ShiftController::class, 'close']);

        Route::get('/transactions', [TransactionController::class, 'index']);
        Route::get('/transactions/{transaction}', [TransactionController::class, 'show']);
        Route::post('/transactions', [TransactionController::class, 'store']);
    });

    Route::middleware('role:owner')->group(function (): void {
        Route::get('/owner/dashboard', [DashboardController::class, 'index']);
        Route::get('/owner/transactions/export', [TransactionController::class, 'export']);
        Route::get('/owner/shifts', [ShiftController::class, 'index']);

        Route::post('/settings', [StoreSettingController::class, 'update']);
        Route::put('/settings', [StoreSettingController::class, 'update']);

        Route::post('/transactions/{transaction}/void', [TransactionController::class, 'void']);

        Route::get('/owner/cashiers', [CashierController::class, 'index']);
        Route::post('/owner/cashiers', [CashierController::class, 'store']);
        Route::put('/owner/cashiers/{cashier}', [CashierController::class, 'update']);
        Route::delete('/owner/cashiers/{cashier}', [CashierController::class, 'destroy']);

        Route::post('/categories', [CategoryController::class, 'store']);
        Route::put('/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

        Route::post('/products', [ProductController::class, 'store']);
        Route::post('/products/{product}', [ProductController::class, 'update']);
        Route::put('/products/{product}', [ProductController::class, 'update']);
        Route::delete('/products/{product}', [ProductController::class, 'destroy']);
        Route::post('/products/{product}/adjust-stock', [ProductController::class, 'adjustStock']);
    });
});
