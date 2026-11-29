<?php
namespace App\Http\Controllers;
use App\Models\Fund;
use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class TransactionController extends Controller {
    public function index(Request $r) {
        return Transaction::with('fund:id,code,name')
            ->when($r->fund_id, fn($q, $v) => $q->where('fund_id', $v))
            ->when($r->type, fn($q, $v) => $q->where('type', $v))
            ->when($r->search, fn($q, $v) => $q->where(fn($w) => $w
                ->where('reference_no', 'like', "%$v%")
                ->orWhere('particulars', 'like', "%$v%")
                ->orWhere('party', 'like', "%$v%")))
            ->orderByDesc('transaction_date')->orderByDesc('id')->limit(200)->get();
    }
    public function store(Request $r) {
        $data = $r->validate([
            'fund_id' => 'required|exists:funds,id',
            'type' => 'required|in:collection,disbursement',
            'reference_no' => 'required|string|max:40',
            'particulars' => 'required|string|max:255',
            'party' => 'required|string|max:255',
            'amount' => 'required|numeric|gt:0',
            'transaction_date' => 'required|date',
        ]);
        if ($data['type'] === 'disbursement') {
            $fund = Fund::findOrFail($data['fund_id']);
            $in = $fund->transactions()->where('type', 'collection')->sum('amount');
            $out = $fund->transactions()->where('type', 'disbursement')->sum('amount');
            $balance = $fund->allocated_amount + $in - $out;
            if ($data['amount'] > $balance) {
                throw ValidationException::withMessages([
                    'amount' => 'Insufficient fund balance. Available: PHP ' . number_format($balance, 2),
                ]);
            }
        }
        return response()->json(Transaction::create($data), 201);
    }
    public function destroy(Transaction $transaction) {
        $transaction->delete();
        return response()->noContent();
    }
}
