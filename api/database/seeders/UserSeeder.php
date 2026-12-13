<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /** Development accounts, one per role. Passwords are listed in the README only. */
    public const DEV_PASSWORD = 'Barangay@2026';

    /**
     * key => [default email, name, role, position title].
     * Each email can be replaced with a real one in api/.env (DEMO_EMAIL_<KEY>), so the
     * 6-digit sign-in code can be received by Gmail. Example: DEMO_EMAIL_ADMIN=you+admin@gmail.com
     */
    public const ACCOUNTS = [
        'admin' => ['admin@barangay.test', 'System Administrator', 'admin', 'System Administrator'],
        'punong.barangay' => ['punong.barangay@barangay.test', 'Hon. Ricardo Santos', 'punong_barangay', 'Punong Barangay'],
        'treasurer' => ['treasurer@barangay.test', 'Maria Cruz', 'treasurer', 'Barangay Treasurer'],
        'yabo' => ['yabo@barangay.test', 'Yabo', 'custodian', 'Barangay Kagawad, Infrastructure'],
        'juan' => ['juan@barangay.test', 'Juan Dela Cruz', 'custodian', 'Barangay Kagawad, Public Works'],
        'auditor' => ['auditor@barangay.test', 'Ana Reyes', 'auditor', 'Internal Auditor'],
    ];

    /** The email to use for a demo account: the .env override if set, otherwise the @barangay.test default. */
    public static function email(string $key): string
    {
        $env = 'DEMO_EMAIL_'.strtoupper(str_replace('.', '_', $key));

        return env($env) ?: self::ACCOUNTS[$key][0];
    }

    public function run(): void
    {
        foreach (self::ACCOUNTS as $key => [, $name, $role, $title]) {
            User::updateOrCreate(['email' => self::email($key)], [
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
