export type ThemeMode = 'light' | 'dark';

export type EventType =
  | 'wind'
  | 'hail'
  | 'flood'
  | 'fire'
  | 'thunderstorm'
  | 'heat'
  | 'blizzard'
  | 'tornado';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  avatarUrl?: string;
  role: 'Admin' | 'Employee';
  status: 'Active' | 'Invited' | 'Disabled';
  createdAt?: string;
}

export interface Property {
  id: string;
  name: string;
  imageUrl?: string;
  street1: string;
  street2?: string;
  city: string;
  state: string;
  country: string;
  zip: string;
  latitude: number;
  longitude: number;
  areaSqFt: number;
  valuation: number;
  propertyType?: string;
  propertySubtype?: string;
  yearBuilt?: number | null;
  valuationSource?: string;
  notes?: string;
  advancedDetails?: {
    fips?: string;
    lotSize?: string;
    buildingArea?: string;
    assessedLandValue?: string;
    assessedImprovementValue?: string;
    totalAssessedValue?: string;
    totalMarketValue?: string;
    marketValueLand?: string;
    marketValueImprovement?: string;
    xCoordinate?: string;
    yCoordinate?: string;
    standardizedLandUseCode?: string;
    netRentableArea?: string;
    accountAddress?: string;
    accountNumber?: string;
    accParcelStateCounty?: string;
    legalBriefDescription?: string;
    legalBriefFullDescription?: string;
  };
  createdAt?: string;
  riskScore: number;
  riskLabel: 'Low' | 'Moderate' | 'High' | 'Critical';
  likelyDamaged: boolean;
  eventType: EventType;
}

export interface AlertRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  type: EventType;
  city: string;
  state: string;
  occurredAt: string;
  summary: string;
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  severityProbability?: number | null;
  impactSignificance?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ServiceRequest {
  id: string;
  requestType: string;
  propertyId: string | null;
  propertyName: string | null;
  requestedBy: string;
  status: 'Pending' | 'Submitted';
  notes: string;
  createdAt: string;
}

export interface DashboardMetrics {
  notifications: number;
  totalProperties: number;
  potentialDamageValuation: number;
  portfolioRiskScore: number;
  likelyDamagedPercent: number;
  portfolioRating: string;
}

export interface SearchResult {
  id: string;
  entity: 'property' | 'alert' | 'request' | 'user';
  title: string;
  subtitle: string;
  href: string;
  score: number;
}
