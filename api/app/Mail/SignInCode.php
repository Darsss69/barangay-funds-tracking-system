<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The 6-digit sign-in code (step 2 of signing in). */
class SignInCode extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public string $code, public string $name, public int $minutes = 5)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your sign-in code: {$this->code}");
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.sign-in-code',
            text: 'emails.sign-in-code-text',
            with: ['barangay' => config('barangay.name'), 'location' => config('barangay.location')],
        );
    }
}
