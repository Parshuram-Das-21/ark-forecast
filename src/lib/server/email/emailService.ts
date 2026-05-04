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

export const renderAdminForcedPasswordResetEmail = (
  firstName: string,
  resetUrl: string
): EmailMessage => ({
  to: '',
  subject: 'Action required — reset your ArkForecast password',
  text: [
    `Hi ${firstName},`,
    '',
    'An ArkForecast administrator has asked you to reset your password.',
    'For your security, your active sessions have been signed out.',
    '',
    'Use the link below to set a new password. The link expires in 15 minutes and can only be used once.',
    '',
    resetUrl,
    '',
    "If you weren't expecting this, reply to this email and we'll take a look.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAccountDisabledEmail = (firstName: string, reason: string | null): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast account has been disabled',
  text: [
    `Hi ${firstName},`,
    '',
    'Your ArkForecast account has been disabled by an administrator and can no longer sign in.',
    reason ? `Reason: ${reason}` : '',
    '',
    "If you believe this is a mistake, reply to this email and we'll take another look.",
    '',
    '— The ArkForecast Team'
  ]
    .filter(Boolean)
    .join('\n')
});

export const renderAdminMfaResetEmail = (
  firstName: string,
  loginUrl: string
): EmailMessage => ({
  to: '',
  subject: 'Action required — MFA reset on your ArkForecast account',
  text: [
    `Hi ${firstName},`,
    '',
    'Your multi-factor authentication has been reset by an ArkForecast administrator.',
    'Your active sessions have been signed out and you will be asked to enroll MFA again at your next sign-in.',
    '',
    `Sign in: ${loginUrl}`,
    '',
    "If you weren't expecting this, reply to this email and we'll take a look.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderInviteEmail = (
  firstName: string,
  companyName: string,
  acceptUrl: string
): EmailMessage => ({
  to: '',
  subject: `You're invited to ArkForecast — ${companyName}`,
  text: [
    `Hi ${firstName},`,
    '',
    `An ArkForecast administrator has invited you to join ${companyName}.`,
    '',
    'Set your password and activate your account using the link below. The link expires in 7 days.',
    '',
    acceptUrl,
    '',
    "If you weren't expecting this invite, ignore this email.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAccountEnabledEmail = (firstName: string, loginUrl: string): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast account has been re-enabled',
  text: [
    `Hi ${firstName},`,
    '',
    'Your ArkForecast account has been re-enabled. You can sign in again.',
    '',
    `Sign in: ${loginUrl}`,
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

// -------- Week 5: admin management notices --------

export const renderAdminPromotedEmail = (
  firstName: string,
  promotedByEmail: string,
  adminUrl: string
): EmailMessage => ({
  to: '',
  subject: 'You are now an ArkForecast platform admin',
  text: [
    `Hi ${firstName},`,
    '',
    `${promotedByEmail} has promoted your account to platform admin.`,
    'You now have access to the admin console.',
    '',
    `Admin console: ${adminUrl}`,
    '',
    'If this was not expected, reply to this email immediately.',
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAdminDemotedEmail = (
  firstName: string,
  demotedByEmail: string
): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast platform-admin access has been removed',
  text: [
    `Hi ${firstName},`,
    '',
    `${demotedByEmail} has removed your platform-admin access.`,
    'Your active admin sessions have been signed out.',
    'Your standard account is unchanged — you can still sign in at the customer dashboard.',
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAdminChangeNoticeEmail = (
  recipientFirstName: string,
  summary: string
): EmailMessage => ({
  to: '',
  subject: 'Platform-admin roster changed',
  text: [
    `Hi ${recipientFirstName},`,
    '',
    'A change to the ArkForecast platform-admin roster just occurred:',
    '',
    `  • ${summary}`,
    '',
    "You're receiving this because you are a platform admin.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderTermsBumpNoticeEmail = (
  recipientFirstName: string,
  previousVersion: string,
  newVersion: string,
  usersReset: number
): EmailMessage => ({
  to: '',
  subject: 'ArkForecast terms of service version bumped',
  text: [
    `Hi ${recipientFirstName},`,
    '',
    `The platform Terms version was bumped from ${previousVersion} to ${newVersion}.`,
    `${usersReset} user(s) will be prompted to re-accept on their next sign-in.`,
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderAdminInviteEmail = (
  firstName: string,
  inviterEmail: string,
  acceptUrl: string
): EmailMessage => ({
  to: '',
  subject: 'You are invited to be an ArkForecast platform admin',
  text: [
    `Hi ${firstName},`,
    '',
    `${inviterEmail} has invited you to join ArkForecast as a platform admin.`,
    'Set your password and activate your account using the link below. The link expires in 7 days.',
    '',
    acceptUrl,
    '',
    'Admin access grants you console privileges across every customer account.',
    "If you weren't expecting this invite, ignore this email.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

// -------- damage report templates --------

export const renderDamageRequestConfirmation = (
  firstName: string,
  propertyName: string,
  startDate: string,
  endDate: string
): EmailMessage => ({
  to: '',
  subject: 'ArkForecast — Damage report request received',
  text: [
    `Hi ${firstName},`,
    '',
    'We received your damage report request and our team is reviewing it.',
    '',
    `Property:    ${propertyName}`,
    `Date range:  ${startDate} to ${endDate}`,
    '',
    "You'll receive another email when your report is ready.",
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

export const renderDamageReportDelivered = (
  firstName: string,
  propertyName: string,
  reportUrl: string
): EmailMessage => ({
  to: '',
  subject: 'ArkForecast — Your damage report is ready',
  text: [
    `Hi ${firstName},`,
    '',
    `Your damage report for ${propertyName} is ready to view.`,
    '',
    `View report: ${reportUrl}`,
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

// -------- damage report structured-log senders --------

export interface DamageRequestConfirmationParams {
  to: string;
  customerName: string;
  requestId: number;
  propertyName: string;
  dateRange: string;
}

export interface DamageReportDeliveredParams {
  to: string;
  customerName: string;
  requestId: number;
  propertyName: string;
  dashboardUrl: string;
}

export function sendDamageRequestConfirmation(params: DamageRequestConfirmationParams): void {
  getEmailService()
    .send({
      to:      params.to,
      subject: 'ArkForecast — Damage report request received',
      text: [
        `Hi ${params.customerName},`,
        '',
        'We received your damage report request and our team is reviewing it.',
        '',
        `Property:    ${params.propertyName}`,
        `Date range:  ${params.dateRange}`,
        '',
        "You'll receive another email when your report is ready.",
        '',
        '— The ArkForecast Team'
      ].join('\n')
    })
    .catch((err: unknown) => console.error('[email:damage-request-confirmation]', err));
}

export function sendDamageReportDelivered(params: DamageReportDeliveredParams): void {
  getEmailService()
    .send({
      to:      params.to,
      subject: 'ArkForecast — Your damage report is ready',
      text: [
        `Hi ${params.customerName},`,
        '',
        `Your damage report for ${params.propertyName} is ready to view.`,
        '',
        `View report: ${params.dashboardUrl}`,
        '',
        '— The ArkForecast Team'
      ].join('\n')
    })
    .catch((err: unknown) => console.error('[email:damage-report-delivered]', err));
}

// -------- invite request templates --------

/** Sent to all active platform admins when a customer submits a new invite request. */
export const renderInviteRequestNotificationEmail = (
  adminFirstName: string,
  requesterName: string,
  companyName: string,
  inviteeEmail: string,
  reviewUrl: string
): EmailMessage => ({
  to: '',
  subject: `[ArkForecast] New user invite request — ${companyName}`,
  text: [
    `Hi ${adminFirstName},`,
    '',
    `${requesterName} from ${companyName} has submitted a user invite request.`,
    '',
    `Invitee email: ${inviteeEmail}`,
    '',
    'Review and approve or reject the request in the admin console:',
    '',
    reviewUrl,
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

/** Sent to the customer user who submitted the invite request when it is approved. */
export const renderInviteRequestApprovedEmail = (
  requesterFirstName: string,
  inviteeFirstName: string,
  inviteeEmail: string
): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast invite request was approved',
  text: [
    `Hi ${requesterFirstName},`,
    '',
    `Your request to invite ${inviteeFirstName} (${inviteeEmail}) has been approved.`,
    'An invite email with account setup instructions has been sent to them.',
    '',
    '— The ArkForecast Team'
  ].join('\n')
});

/** Sent to the customer user who submitted the invite request when it is rejected. */
export const renderInviteRequestRejectedEmail = (
  requesterFirstName: string,
  inviteeFirstName: string,
  inviteeEmail: string,
  reason: string | null
): EmailMessage => ({
  to: '',
  subject: 'Your ArkForecast invite request was not approved',
  text: [
    `Hi ${requesterFirstName},`,
    '',
    `Your request to invite ${inviteeFirstName} (${inviteeEmail}) was not approved at this time.`,
    reason ? `Reason: ${reason}` : '',
    '',
    'If you have questions, please contact your ArkForecast account team.',
    '',
    '— The ArkForecast Team'
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n')
});
