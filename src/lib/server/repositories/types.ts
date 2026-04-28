import type { AlertRecord, DashboardMetrics, Property, ServiceRequest, User } from '$types/domain';

export interface RepositoryContext {
  customerId: number;
  userId?: number;
}

export interface AlertPreferenceInput {
  userName: string;
  frequency: 'instant' | 'daily' | 'weekly';
  channelEmail: boolean;
  channelSms: boolean;
  windEnabled: boolean;
  windOperator: 'all' | 'greater_than' | 'less_than';
  windThresholdMph: number | null;
  hailEnabled: boolean;
  hailOperator: 'all' | 'greater_than' | 'less_than';
  hailThresholdInches: number | null;
}

export interface DamageReportRequestInput {
  propertyIds: string[];
  startDate: string | null;
  endDate: string | null;
  eventTypes: string[];
  criteria: {
    operator: string;
    keyword: string | null;
    pageSize: number;
  };
  notes: string | null;
}

export interface UserCreateInput {
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string;
  password: string;
  sendConfirmation: boolean;
}

export interface UserUpdateInput {
  firstName: string;
  lastName: string | null;
  title: string | null;
  email: string;
  phone: string;
  role: 'Admin' | 'Employee';
}

export interface UserImageRecordInput {
  storagePath: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PropertyCreateInput {
  name: string;
  street1: string;
  street2: string | null;
  city: string;
  state: string;
  country: string;
  zip: string | null;
  latitude?: number | null;
  longitude?: number | null;
  propertyType: string | null;
  propertySubtype: string | null;
  areaSqFt: number | null;
  valuation: number | null;
  yearBuilt: number | null;
  notes: string | null;
  advancedDetails: {
    fips: string | null;
    lotSize: string | null;
    buildingArea: string | null;
    assessedLandValue: string | null;
    assessedImprovementValue: string | null;
    totalAssessedValue: string | null;
    totalMarketValue: string | null;
    marketValueLand: string | null;
    marketValueImprovement: string | null;
    standardizedLandUseCode: string | null;
    netRentableArea: string | null;
    accountAddress: string | null;
    accountNumber: string | null;
    accParcelStateCounty: string | null;
    legalBriefDescription: string | null;
    legalBriefFullDescription: string | null;
  };
}

export interface PropertyImageRecordInput {
  storagePath: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AlertRepository {
  list(context?: RepositoryContext): Promise<AlertRecord[]>;
  listPreferences(context?: RepositoryContext): Promise<AlertPreferenceInput[]>;
  savePreferences(rows: AlertPreferenceInput[], context: RepositoryContext): Promise<{ savedCount: number }>;
}

export interface PropertyRepository {
  list(context?: RepositoryContext): Promise<Property[]>;
  getById(id: string, context?: RepositoryContext): Promise<Property | null>;
  create(input: PropertyCreateInput, context: RepositoryContext): Promise<{ id: string }>;
  update(id: string, input: PropertyCreateInput, context: RepositoryContext): Promise<Property>;
  saveCoordinates(id: string, latitude: number, longitude: number, context: RepositoryContext): Promise<void>;
  saveImage(id: string, image: PropertyImageRecordInput | null, context: RepositoryContext): Promise<void>;
  duplicate(id: string, context: RepositoryContext): Promise<Property>;
  delete(id: string, context?: RepositoryContext): Promise<void>;
}

export interface UserRepository {
  list(context?: RepositoryContext): Promise<User[]>;
  getById(id: string, context?: RepositoryContext): Promise<User | null>;
  create(input: UserCreateInput, context: RepositoryContext): Promise<{ id: string }>;
  update(id: string, input: UserUpdateInput, context?: RepositoryContext): Promise<User>;
  saveAvatar(id: string, image: UserImageRecordInput | null, context?: RepositoryContext): Promise<User>;
  duplicate(id: string, context: RepositoryContext): Promise<User>;
  setStatus(id: string, status: 'active' | 'disabled', context?: RepositoryContext): Promise<User>;
  delete(id: string, context?: RepositoryContext): Promise<void>;
}

export interface ServiceRequestCreateInput {
  serviceType: string;
  propertyId: string;
  notes: string | null;
}

export interface AdminServiceRequest {
  id: number;
  userFullName: string;
  companyName: string;
  propertyName: string | null;
  serviceType: string;
  notes: string | null;
  status: 'pending' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRequestRepository {
  list(context?: RepositoryContext): Promise<ServiceRequest[]>;
  create(input: ServiceRequestCreateInput, context: RepositoryContext): Promise<{ id: number }>;
  listAll(): Promise<AdminServiceRequest[]>;
  markCompleted(id: number): Promise<void>;
  createDamageReportRequest(input: DamageReportRequestInput, context: RepositoryContext): Promise<{ id: number }>;
}

export interface DashboardRepository {
  getMetrics(context?: RepositoryContext): Promise<DashboardMetrics>;
  getAtRiskProperties(context?: RepositoryContext): Promise<Property[]>;
}
