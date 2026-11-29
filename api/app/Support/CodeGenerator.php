<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;

class CodeGenerator
{
    /**
     * Next yearly code for a model, e.g. next(Project::class, 'PRJ', 2026) => "PRJ-2026-004".
     * Call inside a DB transaction so two users cannot get the same number.
     */
    public static function next(string $modelClass, string $prefix, int $year): string
    {
        /** @var Model $modelClass */
        $base = sprintf('%s-%d-', $prefix, $year);
        $last = $modelClass::query()
            ->where('code', 'like', $base.'%')
            ->lockForUpdate()
            ->orderByDesc('code')
            ->value('code');
        $n = $last ? ((int) substr($last, strlen($base))) + 1 : 1;

        return $base.str_pad((string) $n, 3, '0', STR_PAD_LEFT);
    }
}
