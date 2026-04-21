// Free/personal/disposable email providers rejected by the work-email gate.
// Maintained by hand; refresh from upstream disposable-email lists quarterly.
// Lowercase, normalized with no leading dots.
export const FREE_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  // mainstream consumer
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.co.in',
  'ymail.com',
  'rocketmail.com',
  'outlook.com',
  'hotmail.com',
  'hotmail.co.uk',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'tutanota.com',
  'tutanota.de',
  'zoho.com',
  'yandex.com',
  'yandex.ru',
  'mail.com',
  'gmx.com',
  'gmx.de',
  'fastmail.com',
  // common disposable
  'mailinator.com',
  'guerrillamail.com',
  'sharklasers.com',
  '10minutemail.com',
  'temp-mail.org',
  'tempmail.com',
  'dispostable.com',
  'trashmail.com',
  'yopmail.com',
  'throwawaymail.com'
]);

export const isFreeEmailDomain = (email: string): boolean => {
  const at = email.lastIndexOf('@');
  if (at < 0) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return FREE_EMAIL_DOMAINS.has(domain);
};
