<?php

namespace Tests\Feature;

use App\Mail\SignInCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

/** Real-email mode (e.g. Gmail SMTP): the code is emailed and never shown on screen. */
class SignInEmailTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => true, 'mail.default' => 'smtp']); // as if Gmail were configured
        $this->user = User::factory()->role('treasurer')->create(['email' => 'maria@example.com', 'name' => 'Maria Cruz']);
    }

    public function test_code_is_emailed_not_shown_and_works_once(): void
    {
        Mail::fake();

        $res = $this->postJson('/api/auth/login', ['email' => 'maria@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('dev_code', null)            // no yellow box when email is real
            ->assertJsonPath('email', 'ma***@example.com'); // masked on screen

        $sent = null;
        Mail::assertSent(SignInCode::class, function (SignInCode $mail) use (&$sent) {
            $sent = $mail;

            return $mail->hasTo('maria@example.com') && preg_match('/^\d{6}$/', $mail->code) === 1;
        });
        $this->assertStringContainsString($sent->code, $sent->envelope()->subject);
        $this->assertStringContainsString($sent->code, $sent->render()); // the HTML email shows the code

        $this->postJson('/api/auth/verify-otp', ['token' => $res['token'], 'code' => $sent->code])
            ->assertOk()->assertJsonPath('user.email', 'maria@example.com');
        // single use
        $this->postJson('/api/auth/verify-otp', ['token' => $res['token'], 'code' => $sent->code])->assertUnprocessable();
    }

    public function test_clear_error_when_the_email_cannot_be_sent(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP authentication failed'));

        $this->postJson('/api/auth/login', ['email' => 'maria@example.com', 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'We could not send the sign-in code to your email. Please try again in a minute, or contact the administrator.');
    }

    public function test_development_box_still_shows_while_email_is_only_logged(): void
    {
        config(['mail.default' => 'log']);
        $this->postJson('/api/auth/login', ['email' => 'maria@example.com', 'password' => 'password'])
            ->assertOk()->assertJsonPath('dev_code', fn ($c) => preg_match('/^\d{6}$/', (string) $c) === 1);
    }
}
