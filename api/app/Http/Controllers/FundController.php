<?php
namespace App\Http\Controllers;
use App\Models\Fund;
use Illuminate\Http\Request;

class FundController extends Controller {
    public function index() {
        return Fund::withSum(['transactions as collected' => fn($q) => $q->where('type', 'collection')], 'amount')
            ->withSum(['transactions as spent' => fn($q) => $q->where('type', 'disbursement')], 'amount')
            ->orderByDesc('fiscal_year')->orderBy('name')->get()
            ->map(function ($f) {
                $f->collected = (float) $f->collected;
                $f->spent = (float) $f->spent;
                $f->balance = (float) $f->allocated_amount + $f->collected - $f->spent;
                return $f;
            });
    }
    public function store(Request $r) {
        return response()->json(Fund::create($this->rules($r)), 201);
    }
    public function update(Request $r, Fund $fund) {
        $fund->update($this->rules($r, $fund->id));
        return $fund;
    }
    public function destroy(Fund $fund) {
        $fund->delete();
        return response()->noContent();
    }
    private function rules(Request $r, $id = null): array {
        return $r->validate([
            'code' => 'required|string|max:20|unique:funds,code,' . $id,
            'name' => 'required|string|max:255',
            'source' => 'required|string|max:100',
            'fiscal_year' => 'required|integer|between:2000,2100',
            'allocated_amount' => 'required|numeric|min:0',
        ]);
    }
}
