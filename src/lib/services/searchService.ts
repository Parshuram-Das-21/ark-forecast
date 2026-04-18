import { alertRepository } from './repositories/alertRepository';
import { propertyRepository } from './repositories/propertyRepository';
import { serviceRequestRepository } from './repositories/serviceRequestRepository';
import { userRepository } from './repositories/userRepository';
import type { SearchResult } from '$types/domain';

const rankText = (query: string, value: string) => {
  const q = query.trim().toLowerCase();
  const text = value.toLowerCase();
  if (!q) return 0;
  if (text === q) return 100;
  if (text.startsWith(q)) return 80;
  if (text.includes(q)) return 55;
  return 0;
};

export const searchService = {
  async search(query: string): Promise<SearchResult[]> {
    const [properties, alerts, requests, users] = await Promise.all([
      propertyRepository.list(),
      alertRepository.list(),
      serviceRequestRepository.list(),
      userRepository.list()
    ]);

    const results: SearchResult[] = [];

    for (const property of properties) {
      const score = Math.max(
        rankText(query, property.name),
        rankText(query, `${property.street1} ${property.city} ${property.state}`)
      );

      if (score > 0) {
        results.push({
          id: property.id,
          entity: 'property',
          title: property.name,
          subtitle: `${property.street1}, ${property.city}, ${property.state}`,
          href: `/properties/${property.id}`,
          score
        });
      }
    }

    for (const alert of alerts) {
      const score = Math.max(rankText(query, alert.summary), rankText(query, `${alert.type} ${alert.city}`));

      if (score > 0) {
        results.push({
          id: alert.id,
          entity: 'alert',
          title: `${alert.type.toUpperCase()} alert`,
          subtitle: `${alert.propertyName} • ${alert.city}, ${alert.state}`,
          href: '/alerts/notifications',
          score
        });
      }
    }

    for (const request of requests) {
      const score = rankText(query, request.requestType);

      if (score > 0) {
        results.push({
          id: request.id,
          entity: 'request',
          title: request.requestType,
          subtitle: request.status,
          href: '/actions',
          score
        });
      }
    }

    for (const user of users) {
      const score = Math.max(rankText(query, `${user.firstName} ${user.lastName}`), rankText(query, user.email));

      if (score > 0) {
        results.push({
          id: user.id,
          entity: 'user',
          title: `${user.firstName} ${user.lastName}`,
          subtitle: `${user.role} • ${user.status}`,
          href: '/users/list',
          score
        });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 8);
  }
};
