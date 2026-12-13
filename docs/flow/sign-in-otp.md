# Sign-in with a one-time code (OTP)

Signing in takes two steps: **something you know** (email and password) and **something you have** (a 6-digit code sent to your email). There is no public sign-up; the Admin creates accounts.

<!-- png: sign-in-otp-sequence -->
```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant B as Browser (React)
  participant A as API (Laravel)
  participant C as Cache
  participant M as Email (Gmail SMTP)

  U->>B: Email + password
  B->>A: POST /api/auth/login
  alt wrong password, or account deactivated
    A-->>B: 422 "Incorrect email or password" / "account is deactivated"
    Note over A: Failed attempt on a real account is written to the audit log
  else correct
    A->>A: Make a random 6-digit code and a sign-in token
    A->>C: Store HASH of the code, tries = 0, expires in 5 minutes
    A->>M: Send the code to the user's email
    A-->>B: Sign-in token + masked email (+ the code itself only while email is off and APP_DEBUG=true)
  end
  U->>B: Enter the 6-digit code
  B->>A: POST /api/auth/verify-otp (token, code)
  alt code expired, or 5 wrong tries
    A->>C: Delete the code
    A-->>B: 422 "Please sign in again"
  else wrong code
    A->>C: tries + 1
    A-->>B: 422 "That code is not correct"
  else correct code
    A->>C: Delete the code (it can be used only once)
    A->>A: Create an API token (Laravel Sanctum) and write "login" to the audit log
    A-->>B: API token + user (name, role)
    B->>B: Keep the token, open the dashboard for that role
  end
```

## After signing in

<!-- png: sign-in-after -->
```mermaid
flowchart LR
  R["Every request sends<br/>Authorization: Bearer token"] --> K{"Token valid and<br/>account active?"}
  K -- No --> O["401: signed out,<br/>back to the sign-in page"]
  K -- Yes --> P{"Role allowed to do this?<br/>(policy check)"}
  P -- No --> F["403: not allowed"]
  P -- Yes --> OK["Action runs and is<br/>written to the audit log"]
  L["Log out (with confirmation)"] --> D["Token deleted,<br/>'logout' written to the audit log"]
```

## Protections
| Protection | Detail |
|---|---|
| Code never stored in plain text | Only a hash is kept, in the cache, for 5 minutes |
| Limited guesses | 5 wrong codes and the sign-in must start over |
| Rate limits | Login and verify: 10 per minute; resend code: 5 per minute |
| Code is single-use | Deleted as soon as it is used |
| Deactivated accounts | Cannot sign in, and are signed out on their very next request |
| Real email | The code is sent through Gmail (SMTP). If sending fails, the code is discarded and the user sees an error. Only when `MAIL_MAILER=log` and `APP_DEBUG=true` is the code also shown on screen |
