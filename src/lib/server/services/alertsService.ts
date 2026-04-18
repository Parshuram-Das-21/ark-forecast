import { alertRepository } from '$lib/server/repositories';
import type { AlertPreferenceInput, RepositoryContext } from '$lib/server/repositories/types';

export const alertsService = {
  list(context: RepositoryContext) {
    return alertRepository.list(context);
  },

  listPreferences(context: RepositoryContext) {
    return alertRepository.listPreferences(context);
  },

  savePreferences(rows: AlertPreferenceInput[], context: RepositoryContext) {
    return alertRepository.savePreferences(rows, context);
  }
};
