<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** An allocation is a cash advance from a project to one accountable custodian. */
    public function up(): void
    {
        Schema::create('allocations', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();             // CA-2026-001 (auto)
            $t->foreignId('project_id')->constrained('projects')->restrictOnDelete();
            $t->foreignId('custodian_id')->constrained('users')->restrictOnDelete();
            $t->string('purpose', 255);
            $t->decimal('amount', 14, 2);
            $t->date('due_date');                         // liquidation due date
            $t->enum('status', [
                'for_approval', 'approved', 'released', 'liquidating', 'submitted',
                'returned_for_correction', 'audited', 'settled', 'cancelled',
            ])->default('for_approval');
            $t->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('approved_at')->nullable();
            $t->text('decision_remarks')->nullable();
            $t->foreignId('released_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('released_at')->nullable();
            $t->timestamp('liquidation_submitted_at')->nullable();
            $t->foreignId('audited_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('audited_at')->nullable();
            $t->text('audit_remarks')->nullable();
            $t->timestamps();
            $t->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('allocations');
    }
};
