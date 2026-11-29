<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();             // PRJ-2026-001 (auto)
            $t->string('name', 200);
            $t->text('description')->nullable();
            $t->foreignId('fund_id')->constrained('funds')->restrictOnDelete();
            $t->decimal('budget', 14, 2);
            $t->enum('status', [
                'draft', 'for_approval', 'approved', 'ongoing',
                'for_closing', 'closed', 'archived', 'rejected',
            ])->default('draft');
            $t->date('start_date')->nullable();
            $t->date('target_end_date')->nullable();
            $t->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $t->timestamp('submitted_at')->nullable();
            $t->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('approved_at')->nullable();
            $t->text('decision_remarks')->nullable();
            $t->timestamp('closed_at')->nullable();
            $t->timestamp('archived_at')->nullable();
            $t->timestamps();
            $t->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
