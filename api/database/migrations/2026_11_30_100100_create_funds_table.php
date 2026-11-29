<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** A fund is one annual appropriation (e.g. BDF 20% for FY 2026). */
    public function up(): void
    {
        Schema::create('funds', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();             // e.g. BDF-2026
            $t->string('name', 150);
            $t->string('source', 100);                    // IRA, Local Revenue, ...
            $t->unsignedSmallInteger('fiscal_year');
            $t->decimal('appropriation', 14, 2)->default(0);
            $t->timestamps();
            $t->index('fiscal_year');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('funds');
    }
};
