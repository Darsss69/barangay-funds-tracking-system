<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Deactivating an account: the change is stored in the database (users.is_active = 0),
 * written to the audit log, signs the person out, and blocks new sign-ins.
 */
class UserAccountTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $juan;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => true]); // so the login response includes the dev code
        $this->admin = User::factory()->role('admin')->create();
        $this->juan = User::factory()->role('custodian')->create(['name' => 'Juan Dela Cruz', 'email' => 'juan@barangay.test']);
    }

    private function deactivate(User $u, bool $active = false)
    {
        Sanctum::actingAs($this->admin);

        return $this->putJson("/api/users/{$u->id}", [
            'name' => $u->name, 'email' => $u->email, 'role' => $u->role,
            'position_title' => $u->position_title, 'is_active' => $active,
        ]);
    }

    private function login(string $email)
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'password']);
    }

    public function test_deactivated_user_is_stored_logged_signed_out_and_cannot_sign_in(): void
    {
        // Juan is signed in (a real API token, as the browser holds it).
        $token = $this->juan->createToken('web')->plainTextToken;
        $this->getJson('/api/auth/me', ['Authorization' => "Bearer $token"])->assertOk();

        // Admin deactivates him.
        $this->deactivate($this->juan)->assertOk()->assertJsonPath('data.is_active', false);

        // 1. The database row shows it (this is what phpMyAdmin / Workbench displays).
        $this->assertDatabaseHas('users', ['id' => $this->juan->id, 'is_active' => 0]);

        // 2. The audit log records who changed what.
        $log = AuditLog::where('action', 'updated')->where('subject_type', 'user')->where('subject_id', $this->juan->id)->latest('id')->first();
        $this->assertNotNull($log);
        $this->assertSame($this->admin->id, $log->user_id);
        $this->assertTrue($log->old_values['is_active']);
        $this->assertFalse($log->new_values['is_active']);

        // 3. His open session no longer works (all his tokens were deleted).
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/auth/me', ['Authorization' => "Bearer $token"])->assertUnauthorized();
        $this->assertSame(0, $this->juan->tokens()->count());

        // 4. He cannot sign in again.
        $this->login('juan@barangay.test')
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'This account is deactivated. Contact the administrator.');

        // 5. After reactivation he can.
        $this->deactivate($this->juan, true)->assertOk();
        $this->assertDatabaseHas('users', ['id' => $this->juan->id, 'is_active' => 1]);
        $this->login('juan@barangay.test')->assertOk()->assertJsonStructure(['token', 'dev_code']);
    }

    public function test_admin_cannot_deactivate_or_demote_themselves(): void
    {
        $this->deactivate($this->admin)->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->assertDatabaseHas('users', ['id' => $this->admin->id, 'is_active' => 1, 'role' => 'admin']);
    }

    public function test_only_admin_can_deactivate_users(): void
    {
        $treasurer = User::factory()->role('treasurer')->create();
        Sanctum::actingAs($treasurer);
        $this->putJson("/api/users/{$this->juan->id}", [
            'name' => $this->juan->name, 'email' => $this->juan->email, 'role' => 'custodian', 'is_active' => false,
        ])->assertForbidden();
        $this->assertDatabaseHas('users', ['id' => $this->juan->id, 'is_active' => 1]);
    }
}
