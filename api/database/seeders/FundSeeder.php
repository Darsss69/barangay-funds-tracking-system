<?php

namespace Database\Seeders;

use App\Models\Fund;
use Illuminate\Database\Seeder;

class FundSeeder extends Seeder
{
    public function run(): void
    {
        $funds = [
            // FY 2026 annual appropriations
            ['IRA-2026', 'General Fund (IRA / NTA share)', 'IRA', 2026, 2240000],
            ['BDF-2026', 'Barangay Development Fund (20%)', 'IRA', 2026, 640000],
            ['DRRM-2026', 'Disaster Risk Reduction and Management Fund (5%)', 'IRA', 2026, 160000],
            ['SK-2026', 'Sangguniang Kabataan Fund (10%)', 'IRA', 2026, 320000],
            ['LRF-2026', 'Local Revenue Fund', 'Local Revenue', 2026, 250000],
            // Previous year, used by the archived sample project
            ['BDF-2025', 'Barangay Development Fund (20%)', 'IRA', 2025, 600000],
        ];

        foreach ($funds as [$code, $name, $source, $year, $amount]) {
            Fund::updateOrCreate(['code' => $code], [
                'name' => $name, 'source' => $source, 'fiscal_year' => $year, 'appropriation' => $amount,
            ]);
        }
    }
}
