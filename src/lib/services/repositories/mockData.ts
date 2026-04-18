import alerts from '$lib/mock/json/alerts.json';
import properties from '$lib/mock/json/properties.json';
import serviceRequests from '$lib/mock/json/service-requests.json';
import users from '$lib/mock/json/users.json';

import type { AlertRecord, Property, ServiceRequest, User } from '$types/domain';

export const mockUsers = users as User[];
export const mockProperties = properties as Property[];
export const mockAlerts = alerts as AlertRecord[];
export const mockServiceRequests = serviceRequests as ServiceRequest[];
