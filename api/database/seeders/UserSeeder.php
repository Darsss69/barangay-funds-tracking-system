<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /** Development accounts, one per role. Passwords are listed in the README only. */
    public const DEV_PASSWORD = 'Barangay@2026';

    public function run(): void
    {
        $users = [
            ['admin@barangay.test', 'System Administrator', 'admin', 'System Administrator'],
            ['punong.barangay@barangay.test', 'Hon. Ricardo Santos', 'punong_barangay', 'Punong Barangay'],
            ['treasurer@barangay.test', 'Maria Cruz', 'treasurer', 'Barangay Treasurer'],
            ['yabo@barangay.test', 'Yabo', 'custodian', 'Barangay Kagawad, Infrastructure'],
            ['juan@barangay.test', 'Juan Dela Cruz', 'custodian', 'Barangay Kagawad, Public Works'],
            ['auditor@barangay.test', 'Ana Reyes', 'auditor', 'Internal Auditor'],
        ];

        foreach ($users as [$email, $name, $role, $title]) {
            User::updateOrCreate(['email' => $email], [
                'name' => $name,
                'password' => self::DEV_PASSWORD,
                'role' => $role,
                'position_title' => $title,
                'is_active' => true,
                'email_verified_at' => now(),
            ]);
        }
    }
}
