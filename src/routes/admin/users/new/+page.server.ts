import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { isFreeEmailDomain } from '$lib/auth/domainBlocklist';
import {
  InviteError,
  createInvitedUser,
  listCustomerOptions
} from '$lib/server/admin/userManagementService';
import { isSudoWindowFresh } from '$lib/server/auth/session';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { issueInviteToken } from '$lib/server/auth/tokenService';
import { getEmailService, renderInviteEmail } from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';
import { auditEvent } from '$lib/server/admin/auditService';

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

const inviteSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email')
      .max(255)
      .refine((v) => !isFreeEmailDomain(v), {
        message: 'Please use a company email, not a personal address'
      }),
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    role: z.enum(['Admin', 'Employee']),
    customerChoice: z.enum(['existing', 'new']),
    customerId: z
      .union([z.string(), z.undefined(), z.null()])
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || Number.isFinite(v), 'Pick a customer'),
    companyName: z.string().trim().max(200).optional().nullable(),
    phone: z.string().trim().max(50).optional().nullable(),
    title: z.string().trim().max(150).optional().nullable()
  })
  .refine(
    (d) =>
      d.customerChoice === 'existing'
        ? d.customerId !== null
        : Boolean(d.companyName && d.companyName.trim().length > 0),
    {
      message: 'Choose a customer or enter a new company name',
      path: ['customerChoice']
    }
  );

export const load = async () => {
  const customers = await listCustomerOptions();
  return { customers };
};

const flattenZod = (err: z.ZodError): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path[0]?.toString() ?? '_';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
};

export const actions = {
  default: async ({ request, locals, cookies, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');

    // Validate the form first, then gate on the sudo window. If we
    // sudo-check first, an empty or invalid form still triggers the
    // MFA modal — which is both wrong UX and trains admins to paste
    // their code reflexively before realising the input was bad.
    const form = await request.formData();
    const parsed = inviteSchema.safeParse({
      email: form.get('email'),
      firstName: form.get('firstName'),
      lastName: form.get('lastName'),
      role: form.get('role'),
      customerChoice: form.get('customerChoice'),
      customerId: form.get('customerId'),
      companyName: form.get('companyName'),
      phone: form.get('phone'),
      title: form.get('title')
    });

    const values = {
      email: String(form.get('email') ?? ''),
      firstName: String(form.get('firstName') ?? ''),
      lastName: String(form.get('lastName') ?? ''),
      role: String(form.get('role') ?? 'Employee'),
      customerChoice: String(form.get('customerChoice') ?? 'existing'),
      customerId: String(form.get('customerId') ?? ''),
      companyName: String(form.get('companyName') ?? ''),
      phone: String(form.get('phone') ?? ''),
      title: String(form.get('title') ?? '')
    };

    if (!parsed.success) {
      return fail(400, { errors: flattenZod(parsed.error), values });
    }

    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true, values });
    }

    try {
      const result = await createInvitedUser({
        email: parsed.data.email,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        role: parsed.data.role,
        customerId: parsed.data.customerChoice === 'existing' ? parsed.data.customerId : null,
        companyName: parsed.data.customerChoice === 'new' ? parsed.data.companyName ?? null : null,
        phone: parsed.data.phone ?? null,
        title: parsed.data.title ?? null
      });

      const token = await issueInviteToken(result.userId);
      const acceptUrl = `${PUBLIC_APP_URL}/accept-invite?token=${encodeURIComponent(token)}`;
      await getEmailService().send({
        ...renderInviteEmail(result.firstName, result.companyName, acceptUrl),
        to: result.email
      });

      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: result.userId,
        targetCustomerId: result.customerId,
        eventType: 'admin.invited',
        metadata: {
          role: parsed.data.role,
          newCustomer: parsed.data.customerChoice === 'new'
        },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
    } catch (err) {
      if (err instanceof InviteError) {
        const message: Record<string, string> = {
          email_taken: 'A user with that email already exists.',
          invalid_customer: 'Selected customer no longer exists.',
          invalid_input: 'Check the form for missing fields.'
        };
        return fail(409, { errors: { _: message[err.code] ?? 'Invite failed.' } });
      }
      throw err;
    }

    throw redirect(303, '/admin/users?invited=1');
  }
};
