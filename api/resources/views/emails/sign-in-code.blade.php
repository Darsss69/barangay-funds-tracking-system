<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f7f8fa;font-family:'Segoe UI',Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f8fa;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;">
          <tr>
            <td style="padding:20px 28px;border-bottom:3px solid #1d4ed8;">
              <div style="font-size:15px;font-weight:700;">{{ $barangay }}</div>
              <div style="font-size:12px;color:#6b7280;">Barangay Funds Tracking System</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 12px;font-size:15px;">Hello {{ $name }},</p>
              <p style="margin:0 0 20px;font-size:14px;color:#374151;">Use this code to finish signing in:</p>
              <div style="font-size:34px;font-weight:700;letter-spacing:10px;text-align:center;padding:16px 0;background:#eff4ff;border-radius:8px;color:#1d4ed8;font-family:Consolas,'Courier New',monospace;">{{ $code }}</div>
              <p style="margin:20px 0 0;font-size:13px;color:#374151;">The code expires in <strong>{{ $minutes }} minutes</strong> and can be used only once.</p>
              <p style="margin:12px 0 0;font-size:13px;color:#6b7280;">If you did not try to sign in, you can ignore this email, but tell your administrator: someone may know your password.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;">{{ $location }} · This is an automatic message; please do not reply.</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
