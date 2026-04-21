// Public URL used in outbound emails. Override via env in staging / prod.
export const PUBLIC_APP_URL =
  process.env.ARK_PUBLIC_APP_URL?.replace(/\/$/, '') || 'http://localhost:5173';
