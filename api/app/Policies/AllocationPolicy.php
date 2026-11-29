<?php

namespace App\Policies;

use App\Models\Allocation;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class AllocationPolicy
{
    private const LIQUIDATING = ['released', 'liquidating', 'returned_for_correction'];

    public function viewAny(User $user): bool
    {
        return true;
    }

    /** Custodians see only their own cash advances. */
    public function view(User $user, Allocation $a): bool
    {
        return ! $user->hasRole(User::CUSTODIAN) || $a->custodian_id === $user->id;
    }

    public function update(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::ADMIN, User::TREASURER)) {
            return Response::deny('Only the Treasurer or Admin can edit cash advances.');
        }

        return $a->status === 'for_approval'
            ? Response::allow()
            : Response::deny('Only cash advances waiting for approval can be edited.');
    }

    public function decide(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::PUNONG_BARANGAY)) {
            return Response::deny('Only the Punong Barangay can approve or reject cash advances.');
        }

        return $a->status === 'for_approval'
            ? Response::allow()
            : Response::deny('This cash advance is not waiting for approval.');
    }

    public function cancel(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::ADMIN, User::TREASURER)) {
            return Response::deny('Only the Treasurer or Admin can cancel cash advances.');
        }

        return in_array($a->status, ['for_approval', 'approved'], true)
            ? Response::allow()
            : Response::deny('Only cash advances that have not been released can be cancelled.');
    }

    public function release(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::TREASURER)) {
            return Response::deny('Only the Treasurer can release cash.');
        }

        return $a->status === 'approved'
            ? Response::allow()
            : Response::deny('Only approved cash advances can be released.');
    }

    /** Record or edit expenses, and submit the liquidation. */
    public function liquidate(User $user, Allocation $a): Response
    {
        $allowed = $user->hasRole(User::TREASURER)
            || ($user->hasRole(User::CUSTODIAN) && $a->custodian_id === $user->id);
        if (! $allowed) {
            return Response::deny('Only the custodian of this cash advance or the Treasurer can liquidate it.');
        }

        return in_array($a->status, self::LIQUIDATING, true)
            ? Response::allow()
            : Response::deny('Expenses can only be recorded while the cash advance is being liquidated.');
    }

    public function audit(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::AUDITOR)) {
            return Response::deny('Only the Auditor can audit liquidations.');
        }

        return $a->status === 'submitted'
            ? Response::allow()
            : Response::deny('This liquidation has not been submitted for audit.');
    }

    /** Record the return of unspent change. */
    public function refund(User $user, Allocation $a): Response
    {
        if (! $user->hasRole(User::TREASURER)) {
            return Response::deny('Only the Treasurer can record a return of change.');
        }

        return $a->status === 'audited'
            ? Response::allow()
            : Response::deny('Change can be returned only after the liquidation is audited.');
    }
}
