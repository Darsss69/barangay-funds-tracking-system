<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * SUPERTYPE of the generic entity "Transaction".
     * Every movement of money has exactly one row here; `type` is the
     * discriminator telling which subtype table holds the extra details.
     */
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $t) {
            $t->id();
            $t->enum('type', ['release', 'expense', 'refund', 'collection']);
            $t->foreignId('fund_id')->constrained('funds')->restrictOnDelete();
            $t->foreignId('project_id')->nullable()->constrained('projects')->restrictOnDelete();
            $t->foreignId('allocation_id')->nullable()->constrained('allocations')->restrictOnDelete();
            $t->decimal('amount', 14, 2);
            $t->date('transaction_date');
            $t->string('reference_no', 50)->nullable();   // DV no., receipt no. or OR no.
            $t->enum('status', ['posted', 'void'])->default('posted');
            $t->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $t->foreignId('voided_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('voided_at')->nullable();
            $t->string('void_reason', 255)->nullable();
            $t->timestamps();
            $t->index(['type', 'transaction_date']);
            $t->index(['allocation_id', 'type']);
        });

        // Money records are never hard-deleted (they are voided instead).
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'])) {
            DB::unprepared("CREATE TRIGGER transactions_no_delete BEFORE DELETE ON transactions FOR EACH ROW
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Transactions cannot be deleted. Void them instead.'");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
