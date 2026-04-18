import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { DuplicateUserEmailError, usersService } from '$lib/server/services/usersService';

const payloadSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().nullable(),
  email: z.string().email(),
  phone: z.string().min(1),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.')
    .refine(
      (value) =>
        /[A-Z]/.test(value) &&
        /[a-z]/.test(value) &&
        /\d/.test(value) &&
        /[^A-Za-z0-9]/.test(value),
      'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
    ),
  sendConfirmation: z.boolean()
});

export const GET = async (event) => {
  const session = requireSession(event);
  return json(await usersService.list({ customerId: session.customerId, userId: session.userId }));
};

export const POST = async (event) => {
  const session = requireSession(event);
  const { request } = event;
  const body = await request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid user payload.');
  }

  try {
    const result = await usersService.create(parsed.data, { customerId: session.customerId, userId: session.userId });

    return json({
      ok: true,
      result
    });
  } catch (caught) {
    if (caught instanceof DuplicateUserEmailError) {
      return json(
        {
          ok: false,
          message: caught.message
        },
        { status: 409 }
      );
    }

    throw caught;
  }
};
