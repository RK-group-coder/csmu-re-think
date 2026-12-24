export interface SendEmailPayload {
  to: string;
  subject: string;
  bodyText: string;
}

export default async function handler(
  req: { method?: string; body?: SendEmailPayload | string },
  res: {
    status: (code: number) => { json: (data: unknown) => void };
    setHeader?: (k: string, v: string) => void;
  }
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let payload: SendEmailPayload;
  try {
    payload =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as SendEmailPayload)
        : (req.body as SendEmailPayload);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const { to, subject, bodyText } = payload || {};
  if (!to || !subject || !bodyText) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, bodyText' });
  }

  const apiKey = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.RESEND_API_KEY;
  const fromEmail =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      ?.RESEND_FROM_EMAIL || '大慶拾物所 <notify@pickertw.com>';

  if (!apiKey) {
    return res.status(200).json({
      sent: false,
      mode: 'logged_only',
      message: 'RESEND_API_KEY not configured yet; email recorded in Supabase email_logs.',
    });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject,
        text: bodyText,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(502).json({ sent: false, error: errText });
    }

    const result = await response.json();
    return res.status(200).json({ sent: true, mode: 'resend', id: result.id });
  } catch (err) {
    return res.status(500).json({
      sent: false,
      error: err instanceof Error ? err.message : 'Unknown email error',
    });
  }
}

