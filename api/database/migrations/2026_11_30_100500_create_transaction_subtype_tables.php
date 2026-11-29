<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * SUBTYPES of "Transaction". In each table, transaction_id is BOTH the
     * primary key and the foreign key to transactions.id, so a subtype row
     * can exist only once per transaction (a 1-to-1 "is-a" relationship).
     */
    public function up(): void
    {
        $subtypeKey = function (Blueprint $t) {
            $t->foreignId('transaction_id')->primary()->constrained('transactions')->restrictOnDelete();
        };

        // type = release: cash advance handed to a custodian
        Schema::create('release_details', function (Blueprint $t) use ($subtypeKey) {
            $subtypeKey($t);
            $t->string('dv_no', 50);                      // Disbursement Voucher no.
            $t->enum('payment_mode', ['cash', 'check']);
            $t->string('check_no', 50)->nullable();
            $t->string('received_by_name', 150);
        });

        // type = expense: one purchase liquidated against a cash advance
        Schema::create('expense_details', function (Blueprint $t) use ($subtypeKey) {
            $subtypeKey($t);
            $t->string('item_description', 255);
            $t->decimal('quantity', 12, 2);
            $t->string('unit', 30);
            $t->decimal('unit_cost', 14, 2);
            $t->string('supplier', 150);
            $t->string('receipt_no', 50);
            $t->string('receipt_path', 255);              // file in storage/app/private/receipts
            $t->enum('review_status', ['pending', 'approved', 'rejected'])->default('pending');
            $t->text('review_remarks')->nullable();
        });

        // type = refund: unspent change returned by the custodian
        Schema::create('refund_details', function (Blueprint $t) use ($subtypeKey) {
            $subtypeKey($t);
            $t->string('or_no', 50);                      // Official Receipt no.
            $t->foreignId('received_by')->constrained('users')->restrictOnDelete(); // treasurer
        });

        // type = collection: income such as clearance fees
        Schema::create('collection_details', function (Blueprint $t) use ($subtypeKey) {
            $subtypeKey($t);
            $t->string('or_no', 50);
            $t->string('payor', 150);
            $t->string('nature_of_collection', 150);
        });

        // Denomination breakdown of a refund (bills and coins counted).
        Schema::create('refund_denominations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('transaction_id')->constrained('refund_details', 'transaction_id')->restrictOnDelete();
            $t->enum('kind', ['bill', 'coin']);           // a ₱20 exists as both bill and coin
            $t->decimal('denomination', 7, 2);            // 1000, 500, ... 0.25
            $t->unsignedInteger('quantity');
            $t->decimal('subtotal', 14, 2);
            $t->unique(['transaction_id', 'kind', 'denomination']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refund_denominations');
        Schema::dropIfExists('collection_details');
        Schema::dropIfExists('refund_details');
        Schema::dropIfExists('expense_details');
        Schema::dropIfExists('release_details');
    }
};
