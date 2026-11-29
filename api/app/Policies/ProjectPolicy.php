<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ProjectPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    /** Custodians only see projects in which they hold a cash advance. */
    public function view(User $user, Project $project): bool
    {
        return ! $user->hasRole(User::CUSTODIAN)
            || $project->allocations()->where('custodian_id', $user->id)->exists();
    }

    public function create(User $user): bool
    {
        return $user->hasRole(User::ADMIN, User::TREASURER);
    }

    public function update(User $user, Project $project): Response
    {
        if (! $user->hasRole(User::ADMIN, User::TREASURER)) {
            return Response::deny('Only the Treasurer or Admin can edit projects.');
        }

        return in_array($project->status, ['draft', 'rejected'], true)
            ? Response::allow()
            : Response::deny('Only draft or rejected projects can be edited.');
    }

    public function submit(User $user, Project $project): Response
    {
        return $this->update($user, $project);
    }

    /** Approve or reject. */
    public function decide(User $user, Project $project): Response
    {
        if (! $user->hasRole(User::PUNONG_BARANGAY)) {
            return Response::deny('Only the Punong Barangay can approve or reject projects.');
        }

        return $project->status === 'for_approval'
            ? Response::allow()
            : Response::deny('This project is not waiting for approval.');
    }

    public function close(User $user, Project $project): Response
    {
        if (! $user->hasRole(User::ADMIN, User::PUNONG_BARANGAY)) {
            return Response::deny('Only the Punong Barangay or Admin can close projects.');
        }

        return in_array($project->status, ['approved', 'ongoing', 'for_closing'], true)
            ? Response::allow()
            : Response::deny('This project cannot be closed in its current status.');
    }

    public function archive(User $user, Project $project): Response
    {
        if (! $user->hasRole(User::ADMIN, User::PUNONG_BARANGAY)) {
            return Response::deny('Only the Punong Barangay or Admin can archive projects.');
        }

        return $project->status === 'closed'
            ? Response::allow()
            : Response::deny('Only closed projects can be archived.');
    }

    /** Add a cash advance (allocation) to this project. */
    public function allocate(User $user, Project $project): Response
    {
        if (! $user->hasRole(User::ADMIN, User::TREASURER)) {
            return Response::deny('Only the Treasurer or Admin can create cash advances.');
        }

        return in_array($project->status, ['approved', 'ongoing', 'for_closing'], true)
            ? Response::allow()
            : Response::deny('Cash advances can only be added to approved projects.');
    }
}
