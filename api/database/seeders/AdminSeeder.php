<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@barangay.test'],
            ['name' => 'Barangay Admin', 'password' => 'Admin@12345', 'role' => 'admin', 'is_active' => true]
        );
    }
}
