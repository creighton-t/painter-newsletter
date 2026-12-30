import config from '../../../newsletter.config';

/**
 * The double opt-in confirmation email. Kept deliberately plain: one message,
 * one button, works everywhere.
 */
export function confirmationEmail(confirmUrl: string): { subject: string; html: string; text: string } {
	const subject = `Confirm your subscription to ${config.name}`;
	const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background-color:#f6f6f6;">
	<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f6f6;">
		<tr><td align="center" style="padding:32px 16px;">
			<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border-radius:8px;">
				<tr><td style="padding:32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#222222;">
					<p style="margin:0 0 16px;">You (or someone using this address) asked to subscribe to <strong>${escapeHtml(config.name)}</strong>.</p>
					<p style="margin:0 0 24px;">Click the button below to confirm. If you didn't ask for this, just ignore this email and nothing will happen.</p>
					<table role="presentation" cellpadding="0" cellspacing="0"><tr>
						<td style="border-radius:6px;background-color:${config.accentColor};">
							<a href="${confirmUrl}" style="display:inline-block;padding:12px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">Confirm subscription</a>
						</td>
					</tr></table>
					<p style="margin:24px 0 0;font-size:13px;color:#888888;">Or paste this link into your browser:<br><a href="${confirmUrl}" style="color:${config.accentColor};word-break:break-all;">${confirmUrl}</a></p>
				</td></tr>
			</table>
		</td></tr>
	</table>
</body>
</html>`;
	const text = `You (or someone using this address) asked to subscribe to ${config.name}.\n\nConfirm your subscription: ${confirmUrl}\n\nIf you didn't ask for this, ignore this email and nothing will happen.`;
	return { subject, html, text };
}

/** Heads-up to the newsletter's owner that someone confirmed. */
export function newSubscriberEmail(
	email: string,
	total: number | null
): { subject: string; html: string; text: string } {
	const count = total === null ? '' : ` That makes ${total} confirmed ${total === 1 ? 'subscriber' : 'subscribers'}.`;
	const text = `${email} just confirmed their subscription to ${config.name}.${count}`;
	return { subject: `New newsletter subscriber: ${email}`, html: `<p>${escapeHtml(text)}</p>`, text };
}

export function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}
