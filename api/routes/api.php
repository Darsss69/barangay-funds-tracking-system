<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FundController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\EnsureRole;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:10,1');
    Route::post('resend-otp', [AuthController::class, 'resendOtp'])->middleware('throttle:5,1');
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    // Everyone signed in can read
    Route::get('dashboard', DashboardController::class);
    Route::apiResource('funds', FundController::class)->only('index');
    Route::apiResource('transactions', TransactionController::class)->only('index');

    // Admin and treasurer can record and change data
    Route::middleware(EnsureRole::class.':admin,treasurer')->group(function () {
        Route::apiResource('funds', FundController::class)->except(['show', 'index']);
        Route::apiResource('transactions', TransactionController::class)->only(['store', 'destroy']);
    });

    // Only admin manages accounts
    Route::middleware(EnsureRole::class.':admin')->group(function () {
        Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
    });
});
