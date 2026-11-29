<?php
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FundController;
use App\Http\Controllers\TransactionController;
use Illuminate\Support\Facades\Route;

Route::get('/dashboard', DashboardController::class);
Route::apiResource('funds', FundController::class)->except('show');
Route::apiResource('transactions', TransactionController::class)->only(['index', 'store', 'destroy']);
