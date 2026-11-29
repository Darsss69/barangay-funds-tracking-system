<?php

namespace App\Policies;

use App\Models\Transaction;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class TransactionPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    /** Custodians only see transactions of their own cash advances (no collections). */
    public function view(User $user, Transaction $t): bool
    {
        if (! $user->hasRole(User::CUSTODIAN)) {
            return true;
        }

        return $t->allocation_id !== null && $t->allocation?->custodian_id === $user->id;
    }

    public function void(User $user, Transaction $t): Response
    {
        if (! $user->hasRole(User::ADMIN, User::TREASURER)) {
            return Response::deny('Only the Treasurer or Admin can void records.');
        }
        if ($t->isVoid()) {
            return Response::deny('This record is already void.');
        }
        if ($t->project && in_array($t->project->status, ['closed', 'archived'], true)) {
            return Response::deny('Records of a closed or archived project are read-only.');
        }
        $status = $t->allocation?->status;
        if ($t->type === Transaction::EXPENSE && ! in_array($status, ['released', 'liquidating', 'returned_for_correction'], true)) {
            return Response::deny('This liquidation is with the auditor or already audited, so its expenses cannot be voided now.');
        }
        if ($t->type === Transaction::RELEASE && $status !== 'released') {
            return Response::deny('Void the expenses and returns of this cash advance first.');
        }

        return Response::allow();
    }

    /** Edit an expense line (used to correct it after the auditor flags it). */
    public function updateExpense(User $user, Transaction $t): Response
    {
        if ($t->type !== Transaction::EXPENSE || $t->isVoid()) {
            return Response::deny('Only posted expenses can be edited.');
        }

        return (new AllocationPolicy)->liquidate($user, $t->allocation);
    }
}
