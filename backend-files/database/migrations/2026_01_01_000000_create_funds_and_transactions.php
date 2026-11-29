<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('funds', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('name');
            $t->string('source');
            $t->unsignedSmallInteger('fiscal_year');
            $t->decimal('allocated_amount', 14, 2)->default(0);
            $t->timestamps();
        });
        Schema::create('transactions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('fund_id')->constrained()->cascadeOnDelete();
            $t->enum('type', ['collection', 'disbursement']);
            $t->string('reference_no', 40);
            $t->string('particulars');
            $t->string('party');
            $t->decimal('amount', 14, 2);
            $t->date('transaction_date');
            $t->timestamps();
            $t->index(['fund_id', 'transaction_date']);
        });
    }
    public function down(): void {
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('funds');
    }
};
