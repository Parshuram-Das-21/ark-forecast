import { mockAlerts, mockProperties, mockServiceRequests, mockUsers } from '$services/repositories/mockData';
import type {
  AlertPreferenceInput,
  AlertRepository,
  DashboardRepository,
  DamageReportRequestInput,
  PropertyCreateInput,
  PropertyImageRecordInput,
  PropertyRepository,
  ServiceRequestRepository,
  UserCreateInput,
  UserImageRecordInput,
  UserUpdateInput,
  UserRepository
} from '$lib/server/repositories/types';

let mockAlertPreferences: AlertPreferenceInput[] = [
  {
    userName: 'User Name 1',
    frequency: 'weekly',
    channelEmail: true,
    channelSms: true,
    windEnabled: true,
    windOperator: 'all',
    windThresholdMph: null,
    hailEnabled: true,
    hailOperator: 'greater_than',
    hailThresholdInches: null
  },
  {
    userName: 'User Name 2',
    frequency: 'daily',
    channelEmail: true,
    channelSms: false,
    windEnabled: true,
    windOperator: 'all',
    windThresholdMph: null,
    hailEnabled: false,
    hailOperator: 'greater_than',
    hailThresholdInches: null
  }
];

export const mockAlertRepository: AlertRepository = {
  list(): Promise<typeof mockAlerts> {
    return Promise.resolve(mockAlerts);
  },
  listPreferences() {
    return Promise.resolve(structuredClone(mockAlertPreferences));
  },
  savePreferences(rows) {
    mockAlertPreferences = structuredClone(rows);
    return Promise.resolve({
      savedCount: rows.length
    });
  }
};

export const mockPropertyRepository: PropertyRepository = {
  list(): Promise<typeof mockProperties> {
    return Promise.resolve(mockProperties);
  },
  getById(id: string) {
    return Promise.resolve(mockProperties.find((property) => property.id === id) ?? null);
  },
  create(input: PropertyCreateInput) {
    const id = `prop-${mockProperties.length + 1}`;
    return Promise.resolve({ id });
  },
  update(id: string, input: PropertyCreateInput) {
    const existing = mockProperties.find((property) => property.id === id) ?? mockProperties[0];
    const advancedDetails = Object.fromEntries(
      Object.entries(input.advancedDetails ?? {}).filter(([, value]) => value != null && value !== '')
    );

    return Promise.resolve({
      ...existing,
      id,
      name: input.name,
      street1: input.street1,
      street2: input.street2 ?? '',
      city: input.city,
      state: input.state,
      country: input.country,
      propertyType: input.propertyType ?? '',
      propertySubtype: input.propertySubtype ?? '',
      areaSqFt: input.areaSqFt ?? 0,
      valuation: input.valuation ?? 0,
      yearBuilt: input.yearBuilt ?? null,
      notes: input.notes ?? '',
      advancedDetails
    });
  },
  saveCoordinates(id: string, latitude: number, longitude: number) {
    const existing = mockProperties.find((property) => property.id === id) ?? mockProperties[0];
    return Promise.resolve({
      ...existing,
      id,
      latitude,
      longitude
    }).then(() => undefined);
  },
  saveImage(id: string, image: PropertyImageRecordInput | null) {
    return Promise.resolve();
  },
  duplicate(id: string) {
    const existing = mockProperties.find((property) => property.id === id) ?? mockProperties[0];
    return Promise.resolve({
      ...existing,
      id: `prop-${mockProperties.length + 1}`,
      name: `${existing.name} Copy`
    });
  },
  delete() {
    return Promise.resolve();
  }
};

export const mockUserRepository: UserRepository = {
  list(): Promise<typeof mockUsers> {
    return Promise.resolve(mockUsers);
  },
  getById(id: string) {
    return Promise.resolve(mockUsers.find((user) => user.id === id) ?? null);
  },
  create(input: UserCreateInput) {
    const id = `user-${mockUsers.length + 1}`;
    return Promise.resolve({ id });
  },
  update(id: string, input: UserUpdateInput) {
    const existing = mockUsers.find((user) => user.id === id);
    return Promise.resolve({
      ...(existing ?? mockUsers[0]),
      id,
      firstName: input.firstName,
      lastName: input.lastName ?? '',
      email: input.email,
      phone: input.phone,
      title: input.title ?? '',
      role: input.role
    });
  },
  saveAvatar(id: string, image: UserImageRecordInput | null) {
    const existing = mockUsers.find((user) => user.id === id) ?? mockUsers[0];
    return Promise.resolve({
      ...existing,
      id,
      avatarUrl: image?.storagePath ?? ''
    });
  },
  duplicate(id: string) {
    const existing = mockUsers.find((user) => user.id === id) ?? mockUsers[0];
    return Promise.resolve({
      ...existing,
      id: `user-${mockUsers.length + 1}`,
      email: existing.email.replace('@', `+copy@`)
    });
  },
  setStatus(id: string, status: 'active' | 'disabled') {
    const existing = mockUsers.find((user) => user.id === id) ?? mockUsers[0];
    return Promise.resolve({
      ...existing,
      id,
      status: status === 'active' ? 'Active' : 'Disabled'
    });
  },
  delete() {
    return Promise.resolve();
  }
};

export const mockServiceRequestRepository: ServiceRequestRepository = {
  list(): Promise<typeof mockServiceRequests> {
    return Promise.resolve(mockServiceRequests);
  },
  create() {
    return Promise.resolve({ id: Date.now() });
  },
  listAll() {
    return Promise.resolve([]);
  },
  markCompleted() {
    return Promise.resolve();
  },
  createDamageReportRequest(input: DamageReportRequestInput) {
    return Promise.resolve({
      id: Date.now()
    });
  },

  hasOpenDamageRequest() {
    return Promise.resolve(false);
  },
  listAllDamageReportRequests() {
    return Promise.resolve([]);
  },
  listCustomerDamageReportRequests() {
    return Promise.resolve([]);
  },
  updateDamageRequestStatus() {
    return Promise.resolve();
  },
  getDamageReportRequestById() {
    return Promise.resolve(null);
  },
  createDamageReport() {
    return Promise.resolve({ id: Date.now() });
  },
  getDamageReportById() {
    return Promise.resolve(null);
  },
  stampDamageReportPreviewed() {
    return Promise.resolve();
  },
  stampDamageReportSent() {
    return Promise.resolve();
  },
  getPropertyEventHistory() {
    return Promise.resolve([]);
  }
};

export const mockDashboardRepository: DashboardRepository = {
  async getMetrics() {
    const alerts = await mockAlertRepository.list();
    const totalProperties = mockProperties.length;
    const likelyDamagedCount = mockProperties.filter((property) => property.likelyDamaged).length;
    const potentialDamageValuation = mockProperties.reduce((total, property) => total + property.valuation, 0);
    const portfolioRiskScore = Math.round(
      mockProperties.reduce((total, property) => total + property.riskScore, 0) / totalProperties
    );

    return {
      notifications: alerts.length * 1350,
      totalProperties,
      potentialDamageValuation,
      portfolioRiskScore,
      likelyDamagedPercent: Math.round((likelyDamagedCount / totalProperties) * 100),
      portfolioRating: portfolioRiskScore >= 400 ? 'A' : portfolioRiskScore >= 250 ? 'B' : 'C'
    };
  },
  async getAtRiskProperties() {
    return [...mockProperties].sort((a, b) => b.riskScore - a.riskScore);
  }
};
