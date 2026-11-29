<?php
namespace Database\Seeders;
use App\Models\Fund;
use Illuminate\Database\Seeder;

class BarangaySeeder extends Seeder {
    public function run(): void {
        $funds = [
            ['IRA-2026', 'Internal Revenue Allotment', 'IRA', 3200000],
            ['BDF-2026', 'Barangay Development Fund (20%)', 'IRA', 640000],
            ['DRRM-2026', 'Disaster Risk Reduction Fund (5%)', 'Calamity', 160000],
            ['SK-2026', 'Sangguniang Kabataan Fund (10%)', 'SK', 320000],
            ['LRF-2026', 'Local Revenue Fund', 'Local Revenue', 0],
        ];
        foreach ($funds as [$code, $name, $source, $amt]) {
            Fund::updateOrCreate(['code' => $code], [
                'name' => $name, 'source' => $source, 'fiscal_year' => 2026, 'allocated_amount' => $amt,
            ]);
        }
        Fund::where('code', 'LRF-2026')->first()->transactions()->create([
            'type' => 'collection', 'reference_no' => 'OR-0001', 'particulars' => 'Barangay clearance fees',
            'party' => 'Various residents', 'amount' => 18500, 'transaction_date' => now()->subDays(12),
        ]);
        Fund::where('code', 'BDF-2026')->first()->transactions()->create([
            'type' => 'disbursement', 'reference_no' => 'DV-0001', 'particulars' => 'Barangay road canal repair',
            'party' => 'Reyes Construction', 'amount' => 125000, 'transaction_date' => now()->subDays(5),
        ]);
    }
}
