<?php

use App\Http\Controllers\AllocationController;
use App\Http\Controllers\ApprovalController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExpenseController;
use App\Http\Controllers\FundController;
use App\Http\Controllers\MetaController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TransactionController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Support\Facades\Route;

/*
| Who may do what is decided by the policies in app/Policies and the gates in
| AppServiceProvider, not here. Every route below requires a signed-in, active user.
*/

// Public: barangay name for the sign-in screen (nothing sensitive)
Route::get('barangay', fn () => config('barangay'));

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:10,1');
    Route::post('resend-otp', [AuthController::class, 'resendOtp'])->middleware('throttle:5,1');
    Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
    Route::get('meta', [MetaController::class, 'meta']);
    Route::get('search', [MetaController::class, 'search']);
    Route::get('dashboard', DashboardController::class);
    Route::get('approvals', ApprovalController::class);

    // Funds (annual appropriations)
    Route::get('funds', [FundController::class, 'index']);
    Route::post('funds', [FundController::class, 'store']);
    Route::put('funds/{fund}', [FundController::class, 'update']);

    // Projects
    Route::get('projects', [ProjectController::class, 'index']);
    Route::post('projects', [ProjectController::class, 'store']);
    Route::get('projects/{project}', [ProjectController::class, 'show']);
    Route::put('projects/{project}', [ProjectController::class, 'update']);
    Route::get('projects/{project}/activity', [ProjectController::class, 'activity']);
    Route::post('projects/{project}/submit', [ProjectController::class, 'submit']);
    Route::post('projects/{project}/approve', [ProjectController::class, 'approve'])->name('projects.approve');
    Route::post('projects/{project}/reject', [ProjectController::class, 'reject'])->name('projects.reject');
    Route::post('projects/{project}/close', [ProjectController::class, 'close']);
    Route::post('projects/{project}/archive', [ProjectController::class, 'archive']);

    // Cash advances (allocations) and their liquidation
    Route::get('allocations', [AllocationController::class, 'index']);
    Route::post('allocations', [AllocationController::class, 'store']);
    Route::get('allocations/{allocation}', [AllocationController::class, 'show']);
    Route::put('allocations/{allocation}', [AllocationController::class, 'update']);
    Route::post('allocations/{allocation}/approve', [AllocationController::class, 'approve'])->name('allocations.approve');
    Route::post('allocations/{allocation}/reject', [AllocationController::class, 'reject'])->name('allocations.reject');
    Route::post('allocations/{allocation}/cancel', [AllocationController::class, 'cancel'])->name('allocations.cancel');
    Route::post('allocations/{allocation}/release', [AllocationController::class, 'release']);
    Route::post('allocations/{allocation}/expenses', [ExpenseController::class, 'store'])->name('expenses.store');
    Route::post('allocations/{allocation}/submit', [AllocationController::class, 'submit']);
    Route::post('allocations/{allocation}/audit', [AllocationController::class, 'audit']);
    Route::post('allocations/{allocation}/refund', [AllocationController::class, 'refund']);

    // Expense lines (POST for update because it may carry a new receipt file)
    Route::post('expenses/{transaction}', [ExpenseController::class, 'update'])->name('expenses.update');
    Route::get('expenses/{transaction}/receipt', [ExpenseController::class, 'receipt']);

    // Ledger
    Route::get('transactions', [TransactionController::class, 'index']);
    Route::get('transactions/{transaction}', [TransactionController::class, 'show']);
    Route::post('transactions/{transaction}/void', [TransactionController::class, 'void']);
    Route::post('collections', [CollectionController::class, 'store']);

    // Reports
    Route::get('reports/daily', [ReportController::class, 'daily']);
    Route::get('reports/monthly', [ReportController::class, 'monthly']);
    Route::get('reports/year-end', [ReportController::class, 'yearEnd']);
    Route::get('reports/projects/{project}', [ReportController::class, 'project']);
    Route::get('reports/custodians', [ReportController::class, 'custodians']);

    // Administration
    Route::get('audit-logs', [AuditLogController::class, 'index']);
    Route::get('users', [UserController::class, 'index']);
    Route::post('users', [UserController::class, 'store']);
    Route::put('users/{user}', [UserController::class, 'update']);
});
