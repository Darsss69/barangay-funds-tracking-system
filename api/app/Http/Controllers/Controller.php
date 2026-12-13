<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\Database\Eloquent\Builder;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * A list screen asks for one page at a time (?per_page=20&page=2) and gets
     * Laravel's paginated shape (data + meta + links). Without per_page the full
     * list is returned, for drop-downs and reports that need every row.
     */
    protected function listOrPage(Builder $query, Request $r)
    {
        return $r->filled('per_page')
            ? $query->paginate(min(max($r->integer('per_page'), 1), 100))->withQueryString()
            : $query->get();
    }
}
