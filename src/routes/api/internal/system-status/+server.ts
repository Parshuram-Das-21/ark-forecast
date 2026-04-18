import { json } from '@sveltejs/kit';
import { assertInternalApiAuthorized } from '$lib/server/http/internalAuth';
import { databaseDiagnosticsService } from '$lib/server/services/databaseDiagnosticsService';

export const GET = async ({ request }) => {
  assertInternalApiAuthorized(request);

  const diagnostics = await databaseDiagnosticsService.getSystemDiagnostics();

  return json({
    ok: true,
    diagnostics
  });
};
