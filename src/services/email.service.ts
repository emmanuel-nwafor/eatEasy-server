import { config } from '../config/env';

export interface IEmailRecipient {
  email: string;
  name?: string;
}

export interface ISendEmailInput {
  to: IEmailRecipient | IEmailRecipient[];
  subject: string;
  htmlContent: string;
  textContent?: string;
  tags?: string[];
  replyTo?: IEmailRecipient;
}

export interface ISendEmailResult {
  sent: boolean;
  messageId?: string;
  reason?: string;
}

/**
 * Brevo transactional email service.
 *
 * Uses the Brevo v3 REST API directly, so there is no extra SDK to install.
 * When BREVO_API_KEY is empty (local development), the email is logged and
 * skipped instead of failing the request.
 */
export class EmailService {
  private readonly baseUrl = config.brevo.baseUrl;

  public get isConfigured(): boolean {
    return Boolean(config.brevo.apiKey);
  }

  public async send(input: ISendEmailInput): Promise<ISendEmailResult> {
    const recipients = Array.isArray(input.to) ? input.to : [input.to];

    if (recipients.length === 0) {
      return { sent: false, reason: 'no_recipient' };
    }

    if (!this.isConfigured) {
      console.warn(
        `[Email] BREVO_API_KEY is not set. Skipped "${input.subject}" to ${recipients
          .map((r) => r.email)
          .join(', ')}`
      );
      return { sent: false, reason: 'not_configured' };
    }

    const payload = {
      sender: {
        email: config.brevo.senderEmail,
        name: config.brevo.senderName,
      },
      to: recipients.map((recipient) => ({
        email: recipient.email,
        name: recipient.name,
      })),
      subject: input.subject,
      htmlContent: input.htmlContent,
      textContent: input.textContent,
      tags: input.tags,
      replyTo: input.replyTo || {
        email: config.brevo.replyToEmail,
        name: config.brevo.senderName,
      },
    };

    const response = await fetch(`${this.baseUrl}/smtp/email`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.brevo.apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Brevo email failed (${response.status}): ${body}`);
    }

    const result = (await response.json()) as { messageId?: string };
    return { sent: true, messageId: result.messageId };
  }

  public async sendOtp(input: {
    to: string;
    name?: string;
    code: string;
    purpose: string;
    expiresInMinutes: number;
  }): Promise<ISendEmailResult> {
    const title = this.otpTitle(input.purpose);
    return this.send({
      to: { email: input.to, name: input.name },
      subject: `${input.code} is your EatEasy verification code`,
      tags: ['otp', input.purpose.toLowerCase()],
      htmlContent: this.layout(
        title,
        `
        <p style="margin:0 0 8px;">Use this code to continue:</p>
        <p style="font-size:34px;letter-spacing:10px;font-weight:700;color:#0F172A;margin:18px 0;">${input.code}</p>
        <p style="margin:0;color:#6B7280;">This code expires in ${input.expiresInMinutes} minutes. Do not share it with anyone.</p>
        `
      ),
      textContent: `${title}: ${input.code}. This code expires in ${input.expiresInMinutes} minutes.`,
    });
  }

  public async sendWelcome(input: { to: string; name: string; role: string }): Promise<ISendEmailResult> {
    return this.send({
      to: { email: input.to, name: input.name },
      subject: 'Welcome to EatEasy',
      tags: ['welcome'],
      htmlContent: this.layout(
        'Welcome to EatEasy',
        `
        <p style="margin:0 0 12px;">Hi ${this.escape(input.name)},</p>
        <p style="margin:0 0 12px;">Your ${this.escape(input.role.toLowerCase())} account is ready. You can now sign in and manage your account.</p>
        <p style="margin:0;color:#6B7280;">If you did not create this account, ignore this email.</p>
        `
      ),
      textContent: `Welcome to EatEasy, ${input.name}. Your ${input.role.toLowerCase()} account is ready.`,
    });
  }

  public async sendOrderStatus(input: {
    to: string;
    name?: string;
    orderNumber: string;
    status: string;
  }): Promise<ISendEmailResult> {
    const statusLabel = input.status.replace(/_/g, ' ').toLowerCase();
    return this.send({
      to: { email: input.to, name: input.name },
      subject: `Order ${input.orderNumber}: ${statusLabel}`,
      tags: ['order', input.status.toLowerCase()],
      htmlContent: this.layout(
        'Order update',
        `
        <p style="margin:0 0 12px;">Order <strong>${this.escape(input.orderNumber)}</strong> is now <strong>${this.escape(statusLabel)}</strong>.</p>
        <p style="margin:0;color:#6B7280;">Open the EatEasy app to see the full order details.</p>
        `
      ),
      textContent: `Order ${input.orderNumber} is now ${statusLabel}.`,
    });
  }

  public async sendPayout(input: {
    to: string;
    name?: string;
    amount: number;
    bankName: string;
    reference: string;
  }): Promise<ISendEmailResult> {
    const amount = `NGN ${input.amount.toLocaleString('en-NG')}`;
    return this.send({
      to: { email: input.to, name: input.name },
      subject: `Payout sent: ${amount}`,
      tags: ['payout'],
      htmlContent: this.layout(
        'Payout sent',
        `
        <p style="margin:0 0 12px;">We sent <strong>${amount}</strong> to your ${this.escape(input.bankName)} account.</p>
        <p style="margin:0 0 12px;color:#6B7280;">Reference: ${this.escape(input.reference)}</p>
        `
      ),
      textContent: `Payout of ${amount} sent to your ${input.bankName} account. Reference: ${input.reference}.`,
    });
  }

  private otpTitle(purpose: string): string {
    switch (purpose) {
      case 'PASSWORD_RESET':
        return 'Reset your password';
      case 'LOGIN':
        return 'Sign in to EatEasy';
      case 'PHONE_VERIFICATION':
        return 'Verify your phone number';
      case 'REGISTRATION':
      default:
        return 'Verify your email address';
    }
  }

  private escape(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private layout(title: string, body: string): string {
    return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#F4F4EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4EF;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;padding:32px;">
            <tr>
              <td>
                <p style="margin:0 0 24px;font-size:16px;font-weight:700;color:#059669;">EatEasy</p>
                <h1 style="margin:0 0 16px;font-size:24px;color:#0F172A;">${title}</h1>
                <div style="font-size:15px;line-height:1.6;color:#374151;">${body}</div>
                <p style="margin:28px 0 0;font-size:12px;color:#9CA3AF;">This message was sent by EatEasy. Please do not reply to this email.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  }
}

export const emailService = new EmailService();
