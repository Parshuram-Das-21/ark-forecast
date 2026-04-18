import { error, json } from '@sveltejs/kit';
import { assertInternalApiAuthorized } from '$lib/server/http/internalAuth';
import { customerOnboardingService } from '$lib/server/services/customerOnboardingService';

export const GET = async ({ request, url }) => {
  assertInternalApiAuthorized(request);

  const limit = Number.parseInt(url.searchParams.get('limit') ?? '25', 10);
  const previews = await customerOnboardingService.previewConvertibleCustomers(Number.isFinite(limit) ? limit : 25);

  return json({
    count: previews.length,
    previews
  });
};

export const POST = async ({ request }) => {
  assertInternalApiAuthorized(request);

  const body = await request.json();
  const mode = String(body?.mode ?? 'single');

  if (mode === 'batch') {
    const limit = Number.parseInt(String(body?.limit ?? '25'), 10);
    const result = await customerOnboardingService.importConvertibleCustomers(Number.isFinite(limit) ? limit : 25);

    return json({
      ok: true,
      mode: 'batch',
      result
    });
  }

  const sourceUserId = Number.parseInt(String(body?.sourceUserId ?? ''), 10);

  if (!Number.isFinite(sourceUserId)) {
    throw error(400, 'sourceUserId is required for single import mode.');
  }

  const result = await customerOnboardingService.importCustomer(sourceUserId);

  return json({
    ok: true,
    mode: 'single',
    result
  });
};
