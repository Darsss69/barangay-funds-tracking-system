<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Project;

/** Automatic project status changes that follow from allocation changes. */
class Workflow
{
    /**
     * - Ongoing/approved project whose allocations are all settled or cancelled
     *   (with at least one settled) becomes "For closing".
     * - A "For closing" project that gets new open work goes back to "Ongoing".
     */
    public static function refreshProject(Project $project): void
    {
        $project->refresh();
        $statuses = $project->allocations()->pluck('status');
        $allDone = $statuses->isNotEmpty() && $statuses->every(fn ($s) => in_array($s, ['settled', 'cancelled'], true));
        $anySettled = $statuses->contains('settled');
        $anyReleased = $statuses->contains(fn ($s) => ! in_array($s, ['for_approval', 'approved', 'cancelled'], true));

        $new = $project->status;
        if (in_array($project->status, ['approved', 'ongoing'], true) && $allDone && $anySettled) {
            $new = 'for_closing';
        } elseif ($project->status === 'for_closing' && ! $allDone) {
            $new = 'ongoing';
        } elseif ($project->status === 'approved' && $anyReleased) {
            $new = 'ongoing';
        }

        if ($new !== $project->status) {
            $old = $project->status;
            $project->update(['status' => $new]);
            AuditLog::record('status_changed', $project, ['status' => $old], ['status' => $new]);
        }
    }
}
