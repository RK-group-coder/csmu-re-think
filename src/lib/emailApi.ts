export interface EmailDispatchParams {
  to: string;
  subject: string;
  bodyText: string;
}

export async function dispatchNotificationEmail(
  params: EmailDispatchParams
): Promise<{ sent: boolean; mode: string }> {
  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { sent: false, mode: 'logged_only' };
    }
    const data = (await res.json()) as { sent?: boolean; mode?: string };
    return { sent: Boolean(data.sent), mode: data.mode || 'logged_only' };
  } catch {
    return { sent: false, mode: 'logged_only' };
  }
}

