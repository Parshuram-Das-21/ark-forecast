// EmailService — swappable transport for transactional email.
//
// Phase 1 ships a console impl for local dev. Wire a real provider
// (SendGrid / Postmark / SES) in production by implementing the same
// interface and selecting it in emailService.ts based on env vars.

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailService {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleEmailService implements EmailService {
  async send(message: EmailMessage): Promise<void> {
    const divider = '─'.repeat(60);
    // eslint-disable-next-line no-console
    console.log(
      [
        '',
        divider,
        `[email:dev] to=${message.to}`,
        `[email:dev] subject=${message.subject}`,
        divider,
        message.text,
        divider,
        ''
      ].join('\n')
    );
  }
}

let instance: EmailService | null = null;

export const getEmailService = (): EmailService => {
  if (instance) return instance;
  // Provider selection hook — extend here when SendGrid/Postmark/SES is wired in.
  //   if (process.env.SENDGRID_API_KEY) instance = new SendGridEmailService(...)
  instance = new ConsoleEmailService();
  return instance;
};

// Test helper — not used in prod.
export const __setEmailServiceForTest = (svc: EmailService | null) => {
  instance = svc;
};

// -------- canned templates --------

export const renderVerificationEmail = (firstName: string, code: string): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast verification code',
  text: [
    `Hi ${firstName},`,
    '',
    `Your ArkForecast verification code is: ${code}`,
    '',
    'This code expires in 10 minutes. If you did not request it, ignore this email.',
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAdminNewSignupEmail = (user: {
  firstName: string;
  lastName: string;
  email: string;
  companyName: string;
  jobRole: string;
  portfolioSize: string;
  userId: number;
}): EmailMessage => ({
  to: '',
  subject: `[ArkForecast] New signup awaiting approval — ${user.companyName}`,
  text: [
    'A new ArkForecast user has completed signup and is awaiting approval.',
    '',
    `Name:       ${user.firstName} ${user.lastName}`,
    `Email:      ${user.email}`,
    `Company:    ${user.companyName}`,
    `Role:       ${user.jobRole}`,
    `Portfolio:  ${user.portfolioSize}`,
    `User ID:    ${user.userId}`,
    '',
    'Review in the admin console and approve or reject.'
  ].join('\n')
});

export const renderApprovedEmail = (firstName: string, loginUrl: string): EmailMessage => ({
  to: '',
  subject: 'Welcome to ArkForecast — your account is approved',
  text: [
    `Hi ${firstName},`,
    '',
    'Good news — your ArkForecast account has been approved. You can now log in and start monitoring your portfolio.',
    '',
    `Sign in: ${loginUrl}`,
    '',
    'If you run into anything, just reply to this email.',
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderRejectedEmail = (firstName: string, reason: string): EmailMessage => ({
  to: '',
  subject: 'ArkForecast signup update',
  text: [
    `Hi ${firstName},`,
    '',
    "Thanks for your interest in ArkForecast. After reviewing your registration, we're unable to activate your account at this time.",
    '',
    reason ? `Reason: ${reason}` : '',
    '',
    "If you believe this is a mistake, reply to this email and we'll take another look."
  ]
    .filter(Boolean)
    .join('\n')
});

export const renderPasswordResetEmail = (firstName: string, resetUrl: string): EmailMessage => ({
  to: '',
  subject: 'Reset your ArkForecast password',
  text: [
    `Hi ${firstName},`,
    '',
    'Use the link below to reset your password. The link expires in 15 minutes and can only be used once.',
    '',
    resetUrl,
    '',
    "If you didn't ask for this, ignore this email — your password won't change.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});
