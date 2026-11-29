<?php
namespace App\Http\Controllers;
use App\Models\Fund;
use App\Models\Transaction;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller {
    public function __invoke() {
        $allocated = (float) Fund::sum('allocated_amount');
        $collected = (float) Transaction::where('type', 'collection')->sum('amount');
        $spent = (float) Transaction::where('type', 'disbursement')->sum('amount');
        $monthly = DB::table('transactions')
            ->selectRaw("DATE_FORMAT(transaction_date,'%Y-%m') as month, type, SUM(amount) as total")
            ->groupBy('month', 'type')->orderBy('month')->get();
        return [
            'allocated' => $allocated,
            'collected' => $collected,
            'spent' => $spent,
            'balance' => $allocated + $collected - $spent,
            'monthly' => $monthly,
            'recent' => Transaction::with('fund:id,code')->latest('transaction_date')->latest('id')->limit(6)->get(),
        ];
    }
}
