import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import {
  createInviteRequest,
  notifyAdminsOfNewRequest,
  InviteRequestError
} from '$lib/server/admin/inviteRequestService';
import { auditEvent } from '$lib/server/admin/auditService';

const inviteRequestSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().max(80).optional().nullable(),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(255),
  role: z.enum(['Admin', 'Employee']),
  phone: z.string().trim().max(50).optional().nullable(),
  title: z.string().trim().max(150).optional().nullable()
});

const flattenZod = (err: z.ZodError): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path[0]?.toString() ?? '_';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
};

export const actions = {
  default: async ({ request, locals, getClientAddress }) => {
    if (!locals.session) return fail(401, { errors: { _: 'Not authenticated.' } });

    const form = await request.formData();
    const raw = {
      firstName: form.get('firstName'),
      lastName: form.get('lastName'),
      email: form.get('email'),
      role: form.get('role'),
      phone: form.get('phone'),
      title: form.get('title')
    };

    const values = {
      firstName: String(raw.firstName ?? ''),
      lastName: String(raw.lastName ?? ''),
      email: String(raw.email ?? ''),
      role: String(raw.role ?? 'Employee'),
      phone: String(raw.phone ?? ''),
      title: String(raw.title ?? '')
    };

    const parsed = inviteRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return fail(400, { errors: flattenZod(parsed.error), values });
    }

    try {
      const requestId = await createInviteRequest({
        requestingCustomerId: locals.session.customerId,
        requestingUserId: locals.session.userId,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName ?? null,
        email: parsed.data.email,
        role: parsed.data.role,
        phone: parsed.data.phone ?? null,
        title: parsed.data.title ?? null
      });

      await auditEvent({
        actorUserId: locals.session.userId,
        targetCustomerId: locals.session.customerId,
        eventType: 'invite_request.submitted',
        metadata: {
          requestId,
          email: parsed.data.email,
          role: parsed.data.role
        },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });

      await notifyAdminsOfNewRequest(
        [locals.session.firstName, locals.session.lastName].filter(Boolean).join(' '),
        locals.session.firstName,
        parsed.data.email
      );

      return { success: true };
    } catch (err) {
      if (err instanceof InviteRequestError) {
        const messages: Record<string, string> = {
          email_taken: 'A user with that email address already exists.',
          duplicate_pending: 'There is already a pending invite request for that email address.'
        };
        return fail(409, {
          errors: { email: messages[err.code] ?? 'Request could not be submitted.' },
          values
        });
      }
      throw err;
    }
  }
};
