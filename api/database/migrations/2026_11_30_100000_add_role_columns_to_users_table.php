<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->enum('role', ['admin', 'punong_barangay', 'treasurer', 'custodian', 'auditor'])
                ->default('custodian')->after('password');
            $t->string('position_title', 100)->nullable()->after('role');
            $t->boolean('is_active')->default(true)->after('position_title');
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['role', 'position_title', 'is_active']));
    }
};
