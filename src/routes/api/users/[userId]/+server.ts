import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { usersService } from '$lib/server/services/usersService';

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('edit'),
    firstName: z.string().min(1),
    lastName: z.string().nullable(),
    title: z.string().nullable(),
    email: z.string().email(),
    phone: z.string().min(1),
    role: z.enum(['Admin', 'Employee'])
  }),
  z.object({
    action: z.literal('status'),
    status: z.enum(['active', 'disabled'])
  }),
  z.object({
    action: z.literal('duplicate')
  }),
  z.object({
    action: z.literal('avatar'),
    image: z
      .object({
        dataUrl: z.string().min(1),
        filename: z.string().min(1),
        mimeType: z.string().min(1),
        sizeBytes: z.number().int().nonnegative()
      })
      .nullable()
  })
]);

export const PATCH = async (event) => {
  const session = requireSession(event);
  const { params, request } = event;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid user action payload.');
  }

  if (parsed.data.action === 'edit') {
    const user = await usersService.update(params.userId, {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      title: parsed.data.title,
      email: parsed.data.email,
      phone: parsed.data.phone,
      role: parsed.data.role
    }, { customerId: session.customerId, userId: session.userId });
    return json({ ok: true, user });
  }

  if (parsed.data.action === 'status') {
    const user = await usersService.setStatus(params.userId, parsed.data.status, { customerId: session.customerId, userId: session.userId });
    return json({ ok: true, user });
  }

  if (parsed.data.action === 'avatar') {
    const user = await usersService.saveAvatar(params.userId, parsed.data.image, {
      customerId: session.customerId,
      userId: session.userId
    });
    return json({ ok: true, user });
  }

  const user = await usersService.duplicate(params.userId, { customerId: session.customerId, userId: session.userId });
  return json({ ok: true, user });
};

export const DELETE = async (event) => {
  const session = requireSession(event);
  await usersService.delete(event.params.userId, { customerId: session.customerId, userId: session.userId });
  return json({ ok: true });
};
