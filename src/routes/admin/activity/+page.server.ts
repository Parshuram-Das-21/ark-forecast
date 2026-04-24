import {
  ALL_EVENT_TYPES,
  EVENT_TYPE_LABELS,
  isKnownEventType,
  listAuditEvents,
  type EventType
} from '$lib/server/admin/auditService';

const PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

export const load = async ({ url }) => {
  const actorEmail = url.searchParams.get('actor')?.trim() ?? '';
  const targetEmail = url.searchParams.get('target')?.trim() ?? '';
  const fromParam = url.searchParams.get('from')?.trim() ?? '';
  const toParam = url.searchParams.get('to')?.trim() ?? '';

  // "From" is a date (YYYY-MM-DD) → midnight of that day (inclusive lower bound).
  // "To" is a date → shift to midnight of the NEXT day so the selected "to"
  // day is fully included (the service treats the upper bound as exclusive).
  const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
  const fromIso = fromParam || undefined;
  let toIso: string | undefined = toParam || undefined;
  if (toParam && DATE_ONLY.test(toParam)) {
    const d = new Date(`${toParam}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    toIso = d.toISOString();
  }

  const rawTypes = url.searchParams.getAll('type');
  const eventTypes = rawTypes.filter(isKnownEventType) as EventType[];

  const pageParam = Number(url.searchParams.get('page') ?? 1);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

  const sizeParam = Number(url.searchParams.get('size') ?? PAGE_SIZE);
  const pageSize =
    Number.isFinite(sizeParam) && sizeParam > 0
      ? Math.min(MAX_PAGE_SIZE, Math.floor(sizeParam))
      : PAGE_SIZE;

  const { items, total } = await listAuditEvents({
    actorEmail: actorEmail || undefined,
    targetEmail: targetEmail || undefined,
    eventTypes: eventTypes.length > 0 ? eventTypes : undefined,
    fromIso: fromIso || undefined,
    toIso: toIso || undefined,
    limit: pageSize,
    offset: (page - 1) * pageSize
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    filters: {
      actor: actorEmail,
      target: targetEmail,
      // Echo the raw user-entered values back so the inputs repopulate
      // correctly — not the server-shifted toIso used for the SQL bound.
      from: fromParam,
      to: toParam,
      types: eventTypes
    },
    allEventTypes: ALL_EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))
  };
};
