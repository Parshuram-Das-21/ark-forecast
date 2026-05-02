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
  propertyId: string;
  startDate: string;
  endDate: string;
  eventTypes: string[];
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

export type DamageRequestStatus =
  | 'pending'
  | 'processing'
  | 'report_generated'
  | 'sent'
  | 'failed'
  | 'cancelled';

export interface AdminDamageReportRequest {
  id: number;
  customerId: number;
  companyName: string;
  requestedByFullName: string;
  requestedByEmail: string;
  propertyId: number | null;
  propertyName: string | null;
  propertyAddress: string | null;
  propertyStreet: string | null;
  propertyCity: string | null;
  propertyState: string | null;
  propertyZip: string | null;
  propertyCounty: string | null;
  propertyImagePath: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  startDate: string;
  endDate: string;
  eventTypes: string[];
  status: DamageRequestStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  reportId: number | null;
}

export interface PropertyEventRecord {
  eventType: string;
  eventDate: string;
  eventTimeUtc: string;
  impactSignificance: number | null;
  severityProbability: number | null;
}

export type DamageReportStatus = 'generated' | 'sent' | 'failed';

export interface CustomerDamageReportRequest {
  id: number;
  propertyName: string | null;
  propertyAddress: string | null;
  startDate: string;
  endDate: string;
  eventTypes: string[];
  status: DamageRequestStatus;
  notes: string | null;
  createdAt: string;
  reportId: number | null;
  sentAt: string | null;
}

export interface DamageReport {
  id: number;
  damageRequestId: number;
  customerId: number;
  propertyId: number | null;
  filePath: string;
  fileSizeBytes: number | null;
  generatedAt: string;
  generatedByAdminId: number;
  previewedAt: string | null;
  sentAt: string | null;
  status: DamageReportStatus;
}

export interface DamageReportCreateInput {
  damageRequestId: number;
  customerId: number;
  propertyId: number | null;
  filePath: string;
  fileSizeBytes: number;
  generatedByAdminId: number;
}

export interface ServiceRequestRepository {
  list(context?: RepositoryContext): Promise<ServiceRequest[]>;
  create(input: ServiceRequestCreateInput, context: RepositoryContext): Promise<{ id: number }>;
  listAll(): Promise<AdminServiceRequest[]>;
  markCompleted(id: number): Promise<void>;
  createDamageReportRequest(input: DamageReportRequestInput, context: RepositoryContext): Promise<{ id: number }>;
  hasOpenDamageRequest(propertyId: string, startDate: string, endDate: string, context: RepositoryContext): Promise<boolean>;
  listAllDamageReportRequests(): Promise<AdminDamageReportRequest[]>;
  listCustomerDamageReportRequests(context: RepositoryContext): Promise<CustomerDamageReportRequest[]>;
  updateDamageRequestStatus(id: number, status: DamageRequestStatus): Promise<void>;
  getDamageReportRequestById(id: number): Promise<AdminDamageReportRequest | null>;
  createDamageReport(input: DamageReportCreateInput): Promise<{ id: number }>;
  getDamageReportById(reportId: number): Promise<DamageReport | null>;
  stampDamageReportPreviewed(reportId: number): Promise<void>;
  stampDamageReportSent(reportId: number): Promise<void>;
  getPropertyEventHistory(
    propertyId: number,
    startDate: string,
    endDate: string,
    eventTypes: string[]
  ): Promise<PropertyEventRecord[]>;
}

export interface DashboardRepository {
  getMetrics(context?: RepositoryContext): Promise<DashboardMetrics>;
  getAtRiskProperties(context?: RepositoryContext): Promise<Property[]>;
}
