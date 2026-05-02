import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool, getWeatherEnginePool } from '$lib/server/db/mysql';
import { hashPassword } from '$lib/server/auth/password';
import type {
  AdminServiceRequest,
  AlertPreferenceInput,
  AlertRepository,
  DashboardRepository,
  DamageReportRequestInput,
  PropertyCreateInput,
  PropertyImageRecordInput,
  PropertyRepository,
  RepositoryContext,
  ServiceRequestCreateInput,
  ServiceRequestRepository,
  UserCreateInput,
  UserImageRecordInput,
  UserUpdateInput,
  UserRepository
} from '$lib/server/repositories/types';
import type { AlertRecord, DashboardMetrics, Property, ServiceRequest, User } from '$types/domain';

const notImplemented = <T>(repositoryName: string): T => {
  throw new Error(
    `${repositoryName} is in MySQL mode, but the SQL-backed implementation has not been completed yet. This is the next integration step after DB provisioning.`
  );
};

const parseNumericId = (value: string): number => {
  const match = value.match(/(\d+)$/);
  if (!match) {
    return Number.NaN;
  }

  return Number.parseInt(match[1], 10);
};

const formatPropertyId = (id: number): string => `prop-${id}`;
const formatAlertId = (id: number): string => `alert-${id}`;
const formatUserId = (id: number): string => `user-${id}`;
const whereCustomerClause = (tableAlias: string, context?: RepositoryContext): string =>
  context ? ` WHERE ${tableAlias}.customer_id = ${Number(context.customerId)}` : '';

const resolveDefaultCustomerId = async (): Promise<number> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { id: number })[]>(
    `SELECT id FROM customers ORDER BY id ASC LIMIT 1`
  );

  if (!rows[0]) {
    throw new Error('No Ark customer exists yet. Import at least one converted customer before creating dashboard records.');
  }

  return rows[0].id;
};

const resolveDefaultUserId = async (): Promise<number> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { id: number })[]>(
    `SELECT id FROM users ORDER BY id ASC LIMIT 1`
  );

  if (!rows[0]) {
    throw new Error('No Ark user exists yet. Import at least one converted customer before creating dashboard requests.');
  }

  return rows[0].id;
};

const toRiskLabel = (score: number): Property['riskLabel'] => {
  if (score >= 250) return 'Critical';
  if (score >= 200) return 'High';
  if (score >= 100) return 'Moderate';
  return 'Low';
};

type PropertyRow = RowDataPacket & {
  id: number;
  name: string;
  imageUrl: string | null;
  street1: string | null;
  street2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zip: string | null;
  latitude: number | null;
  longitude: number | null;
  areaSqFt: number | null;
  valuation: number | null;
  propertyType: string | null;
  propertySubtype: string | null;
  yearBuilt: number | null;
  valuationSource: string | null;
  notes: string | null;
  advancedDetailsJson: string | null;
  createdAt: string | null;
  riskScore: number | null;
  damageProbabilityPercent: number | null;
  eventType: Property['eventType'] | null;
};

const mapPropertyRow = (row: PropertyRow): Property => {
  const riskScore = Math.round(Number(row.riskScore ?? 0));
  const advancedDetails = row.advancedDetailsJson ? JSON.parse(row.advancedDetailsJson) : {};

  return {
    id: formatPropertyId(row.id),
    name: row.name,
    imageUrl: row.imageUrl ?? undefined,
    street1: row.street1 ?? '',
    street2: row.street2 ?? '',
    city: row.city ?? '',
    state: row.state ?? '',
    country: row.country ?? 'United States',
    zip: row.zip ?? '',
    latitude: Number(row.latitude ?? 0),
    longitude: Number(row.longitude ?? 0),
    areaSqFt: Number(row.areaSqFt ?? 0),
    valuation: Number(row.valuation ?? 0),
    propertyType: row.propertyType ?? '',
    propertySubtype: row.propertySubtype ?? '',
    yearBuilt: row.yearBuilt == null ? null : Number(row.yearBuilt),
    valuationSource: row.valuationSource ?? '',
    notes: row.notes ?? '',
    advancedDetails,
    createdAt: row.createdAt ?? undefined,
    riskScore,
    riskLabel: toRiskLabel(riskScore),
    likelyDamaged: Number(row.damageProbabilityPercent ?? 0) >= 25,
    eventType: row.eventType ?? 'hail'
  };
};

type AlertRow = RowDataPacket & {
  id: number;
  propertyId: number;
  propertyName: string;
  type: AlertRecord['type'];
  city: string | null;
  state: string | null;
  occurredAt: string;
  summary: string;
  severity: AlertRecord['severity'] | null;
  severityProbability: number | null;
  impactSignificance: number | null;
  latitude: number | null;
  longitude: number | null;
};

const toTitleCase = (value: string) =>
  value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());

const parseImpactSignificance = (value: string | number | null | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const deriveSeverity = (severityProbability: number, impactSignificance: number): AlertRecord['severity'] => {
  if (severityProbability >= 90 || impactSignificance >= 2.5) return 'Critical';
  if (severityProbability >= 70 || impactSignificance >= 2) return 'High';
  if (severityProbability >= 50 || impactSignificance >= 1.25) return 'Moderate';
  return 'Low';
};

const deriveEventHeadline = (type: string, severity: AlertRecord['severity']) => {
  const normalizedType = type.toLowerCase();

  if (normalizedType === 'hail') {
    if (severity === 'Critical' || severity === 'High') return 'Severe Hail Warning';
    if (severity === 'Moderate') return 'Moderate Hail Warning';
    return 'Low Hail Advisory';
  }

  if (normalizedType === 'wind') {
    if (severity === 'Critical' || severity === 'High') return 'Severe Thunderstorm Warning';
    if (severity === 'Moderate') return 'Severe Storm Watch';
    return 'Wind Advisory';
  }

  return `${severity} ${toTitleCase(normalizedType)} Alert`;
};

const deriveEventSummary = (type: string, severityProbability: number, impactSignificance: number) => {
  const headline = deriveEventHeadline(type, deriveSeverity(severityProbability, impactSignificance));
  return `${headline}. Severity probability ${Math.round(severityProbability)}% with impact significance ${impactSignificance.toFixed(2)}.`;
};

const mapAlertRow = (row: AlertRow): AlertRecord => {
  return {
    id: formatAlertId(row.id),
    propertyId: formatPropertyId(row.propertyId),
    propertyName: row.propertyName,
    type: row.type,
    city: row.city ?? '',
    state: row.state ?? '',
    occurredAt: row.occurredAt,
    summary: row.summary,
    severity: row.severity ?? 'Moderate',
    severityProbability: row.severityProbability == null ? null : Number(row.severityProbability),
    impactSignificance: row.impactSignificance == null ? null : Number(row.impactSignificance),
    latitude: row.latitude == null ? null : Number(row.latitude),
    longitude: row.longitude == null ? null : Number(row.longitude)
  };
};

type AlertPreferenceRow = RowDataPacket & {
  userName: string;
  frequency: 'instant' | 'daily' | 'weekly';
  channelEmail: number;
  channelSms: number;
  windEnabled: number;
  windOperator: 'all' | 'greater_than' | 'less_than' | null;
  windThresholdMph: number | null;
  hailEnabled: number;
  hailOperator: 'all' | 'greater_than' | 'less_than' | null;
  hailThresholdInches: number | null;
};

const mapAlertPreferenceRow = (row: AlertPreferenceRow): AlertPreferenceInput => ({
  userName: row.userName,
  frequency: row.frequency ?? 'weekly',
  channelEmail: Boolean(row.channelEmail),
  channelSms: Boolean(row.channelSms),
  windEnabled: Boolean(row.windEnabled),
  windOperator: row.windOperator ?? 'all',
  windThresholdMph: row.windThresholdMph == null ? null : Number(row.windThresholdMph),
  hailEnabled: Boolean(row.hailEnabled),
  hailOperator: row.hailOperator ?? 'all',
  hailThresholdInches: row.hailThresholdInches == null ? null : Number(row.hailThresholdInches)
});

type UserRow = RowDataPacket & {
  id: number;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  title: string | null;
  avatarUrl: string | null;
  role: User['role'] | null;
  status: string | null;
  createdAt: string | null;
};

const mapUserRow = (row: UserRow): User => {
  return {
    id: formatUserId(row.id),
    firstName: row.firstName,
    lastName: row.lastName ?? '',
    email: row.email,
    phone: row.phone ?? '',
    title: row.title ?? '',
    avatarUrl: row.avatarUrl ?? '',
    role: row.role ?? 'Employee',
    status: row.status === 'disabled' ? 'Disabled' : row.status === 'active' ? 'Active' : 'Invited',
    createdAt: row.createdAt ?? undefined
  };
};

const propertyBaseSelect = `
  SELECT
    p.id,
    p.name,
    (
      SELECT pi.storage_path
      FROM property_images pi
      WHERE pi.property_id = p.id
      ORDER BY pi.sort_order ASC, pi.id ASC
      LIMIT 1
    ) AS imageUrl,
    p.street_1 AS street1,
    p.street_2 AS street2,
    p.city,
    p.state,
    p.country,
    p.postal_code AS zip,
    p.latitude,
    p.longitude,
    p.area_sqft AS areaSqFt,
    p.property_type AS propertyType,
    p.property_subtype AS propertySubtype,
    p.year_built AS yearBuilt,
    p.valuation_source AS valuationSource,
    p.notes,
    CAST(p.advanced_details_json AS CHAR) AS advancedDetailsJson,
    p.created_at AS createdAt,
    COALESCE(
      (
        SELECT pv.market_value_total
        FROM property_valuations pv
        WHERE pv.property_id = p.id
        ORDER BY COALESCE(pv.valuation_date, DATE(pv.created_at)) DESC, pv.id DESC
        LIMIT 1
      ),
      p.valuation_amount,
      0
    ) AS valuation,
    COALESCE(da.risk_score, eventRisk.propertyRisk, 0) AS riskScore,
    COALESCE(da.damage_probability_percent, CASE WHEN COALESCE(eventRisk.eventCount, 0) > 0 THEN 100 ELSE 0 END, 0) AS damageProbabilityPercent,
    COALESCE(peh.event_type, 'hail') AS eventType
  FROM properties p
  LEFT JOIN (
    SELECT da1.*
    FROM damage_assessments da1
    INNER JOIN (
      SELECT property_id, MAX(assessment_created_at) AS max_assessment_created_at
      FROM damage_assessments
      GROUP BY property_id
    ) latest
      ON latest.property_id = da1.property_id
     AND latest.max_assessment_created_at = da1.assessment_created_at
  ) da
    ON da.property_id = p.id
  LEFT JOIN (
    SELECT
      peh.property_id,
      AVG(COALESCE(peh.severity_probability, 0) * COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0)) AS propertyRisk,
      COUNT(*) AS eventCount
    FROM property_event_history peh
    GROUP BY peh.property_id
  ) eventRisk
    ON eventRisk.property_id = p.id
  LEFT JOIN (
    SELECT peh1.*
    FROM property_event_history peh1
    INNER JOIN (
      SELECT property_id, MAX(event_date) AS max_event_date
      FROM property_event_history
      GROUP BY property_id
    ) latest
      ON latest.property_id = peh1.property_id
     AND latest.max_event_date = peh1.event_date
  ) peh
    ON peh.property_id = p.id
`;

export const mysqlAlertRepository: AlertRepository = {
  async list(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<AlertRow[]>(
      `
      SELECT
        a.id,
        a.property_id AS propertyId,
        p.name AS propertyName,
        LOWER(a.alert_type) AS type,
        p.city,
        p.state,
        DATE_FORMAT(a.occurred_at, '%Y-%m-%dT%H:%i:%sZ') AS occurredAt,
        a.message AS summary,
        a.severity,
        peh.severity_probability AS severityProbability,
        CAST(peh.impact_significance AS DECIMAL(10,2)) AS impactSignificance,
        CAST(JSON_UNQUOTE(JSON_EXTRACT(peh.source_payload_json, '$.latitude')) AS DECIMAL(10,6)) AS latitude,
        CAST(JSON_UNQUOTE(JSON_EXTRACT(peh.source_payload_json, '$.longitude')) AS DECIMAL(10,6)) AS longitude
      FROM alerts a
      INNER JOIN properties p ON p.id = a.property_id
      LEFT JOIN property_event_history peh
        ON peh.weather_engine_event_id = a.weather_engine_event_id
       AND peh.property_id = a.property_id
      ${whereCustomerClause('a', context)}
      ORDER BY a.occurred_at DESC, a.id DESC
    `
    );

    if (rows.length > 0) {
      return rows.map(mapAlertRow);
    }

    const [derivedRows] = await pool.query<AlertRow[]>(
      `
        SELECT
          peh.id AS id,
          p.id AS propertyId,
          p.name AS propertyName,
          LOWER(peh.event_type) AS type,
          p.city,
          p.state,
          DATE_FORMAT(peh.event_date, '%Y-%m-%dT%H:%i:%sZ') AS occurredAt,
          CONCAT(
            CASE
              WHEN LOWER(peh.event_type) = 'hail' AND (COALESCE(peh.severity_probability, 0) >= 90 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2.5) THEN 'Severe Hail Warning'
              WHEN LOWER(peh.event_type) = 'hail' AND (COALESCE(peh.severity_probability, 0) >= 70 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2) THEN 'Severe Hail Warning'
              WHEN LOWER(peh.event_type) = 'hail' AND (COALESCE(peh.severity_probability, 0) >= 50 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 1.25) THEN 'Moderate Hail Warning'
              WHEN LOWER(peh.event_type) = 'hail' THEN 'Low Hail Advisory'
              WHEN LOWER(peh.event_type) = 'wind' AND (COALESCE(peh.severity_probability, 0) >= 90 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2.5) THEN 'Severe Thunderstorm Warning'
              WHEN LOWER(peh.event_type) = 'wind' AND (COALESCE(peh.severity_probability, 0) >= 70 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2) THEN 'Severe Thunderstorm Warning'
              WHEN LOWER(peh.event_type) = 'wind' AND (COALESCE(peh.severity_probability, 0) >= 50 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 1.25) THEN 'Severe Storm Watch'
              WHEN LOWER(peh.event_type) = 'wind' THEN 'Wind Advisory'
              ELSE CONCAT(
                CASE
                  WHEN COALESCE(peh.severity_probability, 0) >= 90 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2.5 THEN 'Critical'
                  WHEN COALESCE(peh.severity_probability, 0) >= 70 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2 THEN 'High'
                  WHEN COALESCE(peh.severity_probability, 0) >= 50 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 1.25 THEN 'Moderate'
                  ELSE 'Low'
                END,
                ' ',
                CONCAT(UCASE(LEFT(REPLACE(REPLACE(peh.event_type, '_', ' '), '-', ' '), 1)), LCASE(SUBSTRING(REPLACE(REPLACE(peh.event_type, '_', ' '), '-', ' '), 2))),
                ' Alert'
              )
            END,
            '. Severity probability ',
            ROUND(COALESCE(peh.severity_probability, 0)),
            '% with impact significance ',
            FORMAT(COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0), 2),
            '.'
          ) AS summary,
          CASE
            WHEN COALESCE(peh.severity_probability, 0) >= 90 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2.5 THEN 'Critical'
            WHEN COALESCE(peh.severity_probability, 0) >= 70 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 2 THEN 'High'
            WHEN COALESCE(peh.severity_probability, 0) >= 50 OR COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0) >= 1.25 THEN 'Moderate'
            ELSE 'Low'
          END AS severity,
          peh.severity_probability AS severityProbability,
          CAST(peh.impact_significance AS DECIMAL(10,2)) AS impactSignificance,
          CAST(JSON_UNQUOTE(JSON_EXTRACT(peh.source_payload_json, '$.latitude')) AS DECIMAL(10,6)) AS latitude,
          CAST(JSON_UNQUOTE(JSON_EXTRACT(peh.source_payload_json, '$.longitude')) AS DECIMAL(10,6)) AS longitude
        FROM property_event_history peh
        INNER JOIN properties p ON p.id = peh.property_id
        ${whereCustomerClause('p', context)}
        ORDER BY peh.event_date DESC, peh.id DESC
      `
    );

    return derivedRows.map(mapAlertRow);
  },
  async listPreferences(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<AlertPreferenceRow[]>(
      `
      SELECT
        CONCAT(u.first_name, CASE WHEN COALESCE(u.last_name, '') = '' THEN '' ELSE CONCAT(' ', u.last_name) END) AS userName,
        ap.frequency,
        ap.channel_email AS channelEmail,
        ap.channel_sms AS channelSms,
        ap.wind_enabled AS windEnabled,
        ap.wind_operator AS windOperator,
        ap.wind_threshold_mph AS windThresholdMph,
        ap.hail_enabled AS hailEnabled,
        ap.hail_operator AS hailOperator,
        ap.hail_threshold_inches AS hailThresholdInches
      FROM alert_preferences ap
      INNER JOIN users u ON u.id = ap.user_id
      ${context ? 'WHERE ap.customer_id = ?' : ''}
      ORDER BY ap.id ASC
    `,
      context ? [context.customerId] : []
    );

    return rows.map(mapAlertPreferenceRow);
  },
  async savePreferences(rows, context) {
    const pool = getArkDashboardPool();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      await connection.query(`DELETE FROM alert_preferences WHERE customer_id = ?`, [context.customerId]);

      for (const row of rows) {
        const [userRows] = await connection.query<(RowDataPacket & { id: number })[]>(
          `
            SELECT id, customer_id
            FROM users
            WHERE customer_id = ?
              AND CONCAT(first_name, CASE WHEN COALESCE(last_name, '') = '' THEN '' ELSE CONCAT(' ', last_name) END) = ?
            ORDER BY id ASC
            LIMIT 1
          `,
          [context.customerId, row.userName]
        );

        if (!userRows[0]) {
          continue;
        }

        await connection.query(
          `
            INSERT INTO alert_preferences (
              customer_id,
              user_id,
              frequency,
              channel_email,
              channel_sms,
              wind_enabled,
              wind_operator,
              wind_threshold_mph,
              hail_enabled,
              hail_operator,
              hail_threshold_inches
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            userRows[0].customer_id,
            userRows[0].id,
            row.frequency,
            row.channelEmail ? 1 : 0,
            row.channelSms ? 1 : 0,
            row.windEnabled ? 1 : 0,
            row.windOperator,
            row.windThresholdMph,
            row.hailEnabled ? 1 : 0,
            row.hailOperator,
            row.hailThresholdInches
          ]
        );
      }

      await connection.commit();

      return {
        savedCount: rows.length
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
};

export const mysqlPropertyRepository: PropertyRepository = {
  async list(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<PropertyRow[]>(
      `${propertyBaseSelect}${whereCustomerClause('p', context)} ORDER BY p.updated_at DESC, p.id DESC`
    );
    return rows.map(mapPropertyRow);
  },
  async getById(id: string, context) {
    const propertyId = parseNumericId(id);
    if (!Number.isFinite(propertyId)) {
      return null;
    }

    const pool = getArkDashboardPool();
    getWeatherEnginePool();
    const [rows] = await pool.query<PropertyRow[]>(
      `${propertyBaseSelect} WHERE p.id = ?${context ? ' AND p.customer_id = ?' : ''} LIMIT 1`,
      context ? [propertyId, context.customerId] : [propertyId]
    );
    return rows[0] ? mapPropertyRow(rows[0]) : null;
  },
  async create(input: PropertyCreateInput, context) {
    const pool = getArkDashboardPool();
    const customerId = context?.customerId ?? (await resolveDefaultCustomerId());
    const [result] = await pool.query<ResultSetHeader>(
      `
        INSERT INTO properties (
          customer_id,
          name,
          street_1,
          street_2,
          city,
          state,
          country,
          postal_code,
          latitude,
          longitude,
          property_type,
          property_subtype,
          area_sqft,
          year_built,
          valuation_amount,
          valuation_source,
          notes,
          advanced_details_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dashboard', ?, ?)
      `,
      [
        customerId,
        input.name,
        input.street1,
        input.street2,
        input.city,
        input.state,
        input.country,
        input.zip ?? null,
        input.latitude ?? null,
        input.longitude ?? null,
        input.propertyType,
        input.propertySubtype,
        input.areaSqFt,
        input.yearBuilt,
        input.valuation,
        input.notes,
        JSON.stringify(input.advancedDetails ?? {})
      ]
    );

    return {
      id: formatPropertyId(result.insertId)
    };
  },
  async update(id: string, input: PropertyCreateInput, context) {
    const propertyId = parseNumericId(id);
    if (!Number.isFinite(propertyId)) {
      throw new Error('Invalid property id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `
        UPDATE properties
        SET
          name = ?,
          street_1 = ?,
          street_2 = ?,
          city = ?,
          state = ?,
          country = ?,
          postal_code = ?,
          latitude = ?,
          longitude = ?,
          property_type = ?,
          property_subtype = ?,
          area_sqft = ?,
          year_built = ?,
          valuation_amount = ?,
          valuation_source = 'dashboard',
          notes = ?,
          advanced_details_json = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
          ${context ? 'AND customer_id = ?' : ''}
      `,
      context
        ? [
            input.name,
            input.street1,
            input.street2,
            input.city,
            input.state,
            input.country,
            input.zip ?? null,
            input.latitude ?? null,
            input.longitude ?? null,
            input.propertyType,
            input.propertySubtype,
            input.areaSqFt,
            input.yearBuilt,
            input.valuation,
            input.notes,
            JSON.stringify(input.advancedDetails ?? {}),
            propertyId,
            context.customerId
          ]
        : [
            input.name,
            input.street1,
            input.street2,
            input.city,
            input.state,
            input.country,
            input.zip ?? null,
            input.latitude ?? null,
            input.longitude ?? null,
            input.propertyType,
            input.propertySubtype,
            input.areaSqFt,
            input.yearBuilt,
            input.valuation,
            input.notes,
            JSON.stringify(input.advancedDetails ?? {}),
            propertyId
          ]
    );

    const updated = await this.getById(id, context);
    if (!updated) {
      throw new Error('Unable to load updated property.');
    }

    return updated;
  },
  async saveCoordinates(id: string, latitude: number, longitude: number, context) {
    const propertyId = parseNumericId(id);
    if (!Number.isFinite(propertyId)) {
      throw new Error('Invalid property id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `
        UPDATE properties
        SET
          latitude = ?,
          longitude = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
          ${context ? 'AND customer_id = ?' : ''}
      `,
      context ? [latitude, longitude, propertyId, context.customerId] : [latitude, longitude, propertyId]
    );
  },
  async saveImage(id: string, image: PropertyImageRecordInput | null, context) {
    const propertyId = parseNumericId(id);
    if (!Number.isFinite(propertyId)) {
      throw new Error('Invalid property id.');
    }

    const pool = getArkDashboardPool();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      await connection.query(
        `DELETE FROM property_images WHERE property_id = ? ${
          context
            ? 'AND EXISTS (SELECT 1 FROM properties p WHERE p.id = property_images.property_id AND p.customer_id = ?)'
            : ''
        }`,
        context ? [propertyId, context.customerId] : [propertyId]
      );

      if (image) {
        await connection.query(
          `
            INSERT INTO property_images (
              property_id,
              storage_path,
              filename,
              mime_type,
              size_bytes,
              sort_order
            ) VALUES (?, ?, ?, ?, ?, 0)
          `,
          [propertyId, image.storagePath, image.filename, image.mimeType, image.sizeBytes]
        );
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async duplicate(id: string, context) {
    const property = await this.getById(id, context);
    if (!property) {
      throw new Error('Property not found.');
    }

    const customerId = context?.customerId ?? (await resolveDefaultCustomerId());
    const pool = getArkDashboardPool();
    const [result] = await pool.query<ResultSetHeader>(
      `
        INSERT INTO properties (
          customer_id,
          name,
          street_1,
          street_2,
          city,
          state,
          country,
          postal_code,
          latitude,
          longitude,
          property_type,
          property_subtype,
          area_sqft,
          year_built,
          valuation_amount,
          valuation_source,
          notes,
          advanced_details_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dashboard', ?, ?)
      `,
      [
        customerId,
        `${property.name} Copy`,
        property.street1,
        property.street2 || null,
        property.city,
        property.state,
        property.country,
        property.zip,
        property.latitude || null,
        property.longitude || null,
        property.propertyType || null,
        property.propertySubtype || null,
        property.areaSqFt || null,
        property.yearBuilt ?? null,
        property.valuation || null,
        property.notes || null,
        JSON.stringify(property.advancedDetails ?? {})
      ]
    );

    const duplicated = await this.getById(formatPropertyId(result.insertId), context);
    if (!duplicated) {
      throw new Error('Unable to load duplicated property.');
    }

    return duplicated;
  },
  async delete(id: string, context) {
    const propertyId = parseNumericId(id);
    if (!Number.isFinite(propertyId)) {
      throw new Error('Invalid property id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `DELETE FROM properties WHERE id = ? ${context ? 'AND customer_id = ?' : ''}`,
      context ? [propertyId, context.customerId] : [propertyId]
    );
  }
};

export const mysqlUserRepository: UserRepository = {
  async list(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<UserRow[]>(
      `
      SELECT
        u.id,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.email,
        u.phone,
        u.title,
        u.avatar_url AS avatarUrl,
        u.role,
        u.status,
        DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt
      FROM users u
      ${context ? 'WHERE u.customer_id = ?' : ''}
      ORDER BY u.created_at DESC, u.id DESC
    `,
      context ? [context.customerId] : []
    );

    return rows.map(mapUserRow);
  },
  async getById(id: string, context) {
    const userId = parseNumericId(id);
    if (!Number.isFinite(userId)) {
      return null;
    }

    const pool = getArkDashboardPool();
    const [rows] = await pool.query<UserRow[]>(
      `
        SELECT
          u.id,
          u.first_name AS firstName,
          u.last_name AS lastName,
          u.email,
          u.phone,
          u.title,
          u.avatar_url AS avatarUrl,
          u.role,
          u.status,
          DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt
        FROM users u
        WHERE u.id = ?
          ${context ? 'AND u.customer_id = ?' : ''}
        LIMIT 1
      `,
      context ? [userId, context.customerId] : [userId]
    );

    return rows[0] ? mapUserRow(rows[0]) : null;
  },
  async create(input: UserCreateInput, context) {
    const pool = getArkDashboardPool();
    const customerId = context?.customerId ?? (await resolveDefaultCustomerId());
    const passwordHash = hashPassword(input.password);
    const [result] = await pool.query<ResultSetHeader>(
      `
        INSERT INTO users (
          customer_id,
          first_name,
          last_name,
          email,
          phone,
          title,
          role,
          password_hash,
          status,
          is_primary_contact
        ) VALUES (?, ?, ?, ?, ?, '', 'Employee', ?, ?, 0)
      `,
      [customerId, input.firstName, input.lastName, input.email, input.phone, passwordHash, input.sendConfirmation ? 'invited' : 'active']
    );

    return {
      id: formatUserId(result.insertId)
    };
  },
  async update(id: string, input: UserUpdateInput, context) {
    const userId = parseNumericId(id);
    if (!Number.isFinite(userId)) {
      throw new Error('Invalid user id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `
        UPDATE users
        SET
          first_name = ?,
          last_name = ?,
          title = ?,
          email = ?,
          phone = ?,
          role = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
          ${context ? 'AND customer_id = ?' : ''}
      `,
      context
        ? [input.firstName, input.lastName, input.title, input.email, input.phone, input.role, userId, context.customerId]
        : [input.firstName, input.lastName, input.title, input.email, input.phone, input.role, userId]
    );

    const updated = await this.getById(id, context);
    if (!updated) {
      throw new Error('Unable to load updated user.');
    }

    return updated;
  },
  async saveAvatar(id: string, image: UserImageRecordInput | null, context) {
    const userId = parseNumericId(id);
    if (!Number.isFinite(userId)) {
      throw new Error('Invalid user id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `
        UPDATE users
        SET
          avatar_url = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
          ${context ? 'AND customer_id = ?' : ''}
      `,
      context ? [image?.storagePath ?? null, userId, context.customerId] : [image?.storagePath ?? null, userId]
    );

    const updated = await this.getById(id, context);
    if (!updated) {
      throw new Error('Unable to load updated user.');
    }

    return updated;
  },
  async duplicate(id: string, context) {
    const user = await this.getById(id, context);
    if (!user) {
      throw new Error('User not found.');
    }

    const customerId = context?.customerId ?? (await resolveDefaultCustomerId());
    const pool = getArkDashboardPool();
    const timestamp = Date.now();
    const [localPart, domainPart = 'example.com'] = user.email.split('@');
    const email = `${localPart}+copy${timestamp}@${domainPart}`;

    const [result] = await pool.query<ResultSetHeader>(
      `
        INSERT INTO users (
          customer_id,
          first_name,
          last_name,
          email,
          phone,
          title,
          role,
          status,
          is_primary_contact
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'invited', 0)
      `,
      [customerId, user.firstName, user.lastName, email, user.phone, user.title, user.role]
    );

    const duplicated = await this.getById(formatUserId(result.insertId), context);
    if (!duplicated) {
      throw new Error('Unable to load duplicated user.');
    }

    return duplicated;
  },
  async setStatus(id: string, status: 'active' | 'disabled', context) {
    const userId = parseNumericId(id);
    if (!Number.isFinite(userId)) {
      throw new Error('Invalid user id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(
      `UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? ${context ? 'AND customer_id = ?' : ''}`,
      context ? [status, userId, context.customerId] : [status, userId]
    );

    const updated = await this.getById(id, context);
    if (!updated) {
      throw new Error('Unable to load updated user.');
    }

    return updated;
  },
  async delete(id: string, context) {
    const userId = parseNumericId(id);
    if (!Number.isFinite(userId)) {
      throw new Error('Invalid user id.');
    }

    const pool = getArkDashboardPool();
    await pool.query(`DELETE FROM users WHERE id = ? ${context ? 'AND customer_id = ?' : ''}`, context ? [userId, context.customerId] : [userId]);
  }
};

function mapDamageRequestRow(row: RowDataPacket): import('./types').AdminDamageReportRequest {
  return {
    id:                   row.id as number,
    customerId:           row.customer_id as number,
    companyName:          row.company_name as string,
    requestedByFullName:  row.requested_by_full_name as string,
    requestedByEmail:     row.requested_by_email as string,
    propertyId:           (row.property_id as number | null) ?? null,
    propertyName:         (row.property_name as string | null) ?? null,
    propertyAddress:      (row.property_address as string | null) ?? null,
    propertyStreet:       (row.property_street as string | null) ?? null,
    propertyCity:         (row.property_city as string | null) ?? null,
    propertyState:        (row.property_state as string | null) ?? null,
    propertyZip:          (row.property_zip as string | null) ?? null,
    propertyCounty:       (row.property_county as string | null) ?? null,
    customerEmail:        (row.customer_email as string | null) ?? null,
    customerPhone:        (row.customer_phone as string | null) ?? null,
    propertyImagePath:    (row.property_image_path as string | null) ?? null,
    startDate:            row.start_date as string,
    endDate:              row.end_date as string,
    eventTypes:           JSON.parse(row.event_types_json ?? '[]') as string[],
    status:               row.status as import('./types').DamageRequestStatus,
    notes:                (row.notes as string | null) ?? null,
    createdAt:            row.created_at as string,
    updatedAt:            row.updated_at as string,
    reportId:             (row.report_id as number | null) ?? null
  };
}

export const mysqlServiceRequestRepository: ServiceRequestRepository = {
  async list(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<
      (RowDataPacket & {
        id: number;
        requestType: string;
        propertyId: number | null;
        propertyName: string | null;
        requestedBy: string;
        status: string;
        notes: string | null;
        createdAt: string;
      })[]
    >(
      `
      SELECT
        sr.id,
        sr.request_type AS requestType,
        sr.property_id AS propertyId,
        p.name AS propertyName,
        CONCAT(u.first_name, CASE WHEN COALESCE(u.last_name, '') = '' THEN '' ELSE CONCAT(' ', u.last_name) END) AS requestedBy,
        sr.status,
        sr.notes,
        DATE_FORMAT(sr.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt
      FROM service_requests sr
      INNER JOIN users u ON u.id = sr.requested_by_user_id
      LEFT JOIN properties p ON p.id = sr.property_id
      ${context ? 'WHERE sr.customer_id = ?' : ''}
      ORDER BY sr.created_at DESC, sr.id DESC
    `,
      context ? [context.customerId] : []
    );

    return rows.map(
      (row): ServiceRequest => ({
        id: String(row.id),
        requestType: row.requestType,
        propertyId: row.propertyId == null ? null : formatPropertyId(row.propertyId),
        propertyName: row.propertyName ?? null,
        requestedBy: row.requestedBy,
        status: row.status === 'submitted' || row.status === 'completed' ? 'Submitted' : 'Pending',
        notes: row.notes ?? '',
        createdAt: row.createdAt
      })
    );
  },
  async create(input: ServiceRequestCreateInput, context: RepositoryContext) {
    const pool = getArkDashboardPool();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO service_requests (customer_id, requested_by_user_id, property_id, request_type, status, notes)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [context.customerId, context.userId, parseNumericId(input.propertyId), input.serviceType, input.notes ?? null]
    );
    return { id: result.insertId };
  },
  async listAll() {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<
      (RowDataPacket & {
        id: number;
        userFullName: string;
        companyName: string;
        propertyName: string | null;
        serviceType: string;
        notes: string | null;
        status: string;
        createdAt: string;
        updatedAt: string;
      })[]
    >(
      `SELECT
         sr.id,
         CONCAT(u.first_name, CASE WHEN COALESCE(u.last_name, '') = '' THEN '' ELSE CONCAT(' ', u.last_name) END) AS userFullName,
         c.name AS companyName,
         p.name AS propertyName,
         sr.request_type AS serviceType,
         sr.notes,
         sr.status,
         DATE_FORMAT(sr.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt,
         DATE_FORMAT(sr.updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updatedAt
       FROM service_requests sr
       INNER JOIN users u ON u.id = sr.requested_by_user_id
       INNER JOIN customers c ON c.id = sr.customer_id
       LEFT JOIN properties p ON p.id = sr.property_id
       WHERE sr.status IN ('pending', 'completed')
       ORDER BY sr.created_at DESC, sr.id DESC`
    );
    return rows.map(
      (row): AdminServiceRequest => ({
        id: row.id,
        userFullName: row.userFullName,
        companyName: row.companyName,
        propertyName: row.propertyName ?? null,
        serviceType: row.serviceType,
        notes: row.notes,
        status: row.status === 'completed' ? 'completed' : 'pending',
        createdAt: row.createdAt,
        updatedAt: row.updatedAt
      })
    );
  },
  async markCompleted(id: number) {
    const pool = getArkDashboardPool();
    await pool.query(`UPDATE service_requests SET status = 'completed', updated_at = NOW() WHERE id = ?`, [id]);
  },
  async createDamageReportRequest(input: DamageReportRequestInput, context) {
    const pool = getArkDashboardPool();
    const customerId = context?.customerId ?? (await resolveDefaultCustomerId());
    const requestedByUserId = context?.userId ?? (await resolveDefaultUserId());
    const numericPropertyId = parseNumericId(input.propertyId);
    const [result] = await pool.query<ResultSetHeader>(
      `
        INSERT INTO damage_report_requests (
          customer_id,
          requested_by_user_id,
          property_ids_json,
          start_date,
          end_date,
          event_types_json,
          status,
          delivery_email,
          notes
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, ?)
      `,
      [
        customerId,
        requestedByUserId,
        JSON.stringify([numericPropertyId]),
        input.startDate,
        input.endDate,
        JSON.stringify(input.eventTypes),
        input.notes
      ]
    );

    return { id: result.insertId };
  },

  async hasOpenDamageRequest(propertyId, startDate, endDate, context) {
    const pool = getArkDashboardPool();
    const customerId = context.customerId;
    const numericPropertyId = parseNumericId(propertyId);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM damage_report_requests
       WHERE customer_id = ?
         AND JSON_CONTAINS(property_ids_json, JSON_ARRAY(?))
         AND start_date = ?
         AND end_date = ?
         AND status IN ('pending', 'processing', 'report_generated')
       LIMIT 1`,
      [customerId, numericPropertyId, startDate, endDate]
    );
    return rows.length > 0;
  },

  async listAllDamageReportRequests() {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
         drr.id,
         drr.customer_id,
         c.name                                                                    AS company_name,
         CONCAT(u.first_name, ' ', u.last_name)                                   AS requested_by_full_name,
         u.email                                                                   AS requested_by_email,
         p.name                                                                    AS property_name,
         CASE WHEN p.id IS NOT NULL
           THEN CONCAT(p.street_1, ', ', p.city, ', ', p.state)
           ELSE NULL
         END                                                                       AS property_address,
         p.street_1                                                                AS property_street,
         p.city                                                                    AS property_city,
         p.state                                                                   AS property_state,
         p.postal_code                                                             AS property_zip,
         CASE
           WHEN p.notes LIKE 'Imported county:%'
             THEN NULLIF(TRIM(SUBSTRING(p.notes, LOCATE(':', p.notes) + 1)), '')
           ELSE NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.advanced_details_json, '$.accParcelStateCounty')), 'null')
         END                                                                       AS property_county,
         c.primary_email                                                           AS customer_email,
         c.primary_phone                                                           AS customer_phone,
         (SELECT pi.storage_path FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS property_image_path,
         CAST(JSON_UNQUOTE(JSON_EXTRACT(drr.property_ids_json, '$[0]')) AS UNSIGNED) AS property_id,
         DATE_FORMAT(drr.start_date, '%Y-%m-%d')                                  AS start_date,
         DATE_FORMAT(drr.end_date,   '%Y-%m-%d')                                  AS end_date,
         drr.event_types_json,
         drr.status,
         drr.notes,
         DATE_FORMAT(drr.created_at, '%Y-%m-%dT%H:%i:%sZ')                       AS created_at,
         DATE_FORMAT(drr.updated_at, '%Y-%m-%dT%H:%i:%sZ')                       AS updated_at,
         dr.id                                                                     AS report_id
       FROM damage_report_requests drr
       INNER JOIN customers c ON c.id = drr.customer_id
       INNER JOIN users     u ON u.id = drr.requested_by_user_id
       LEFT  JOIN properties p
              ON p.id = CAST(JSON_UNQUOTE(JSON_EXTRACT(drr.property_ids_json, '$[0]')) AS UNSIGNED)
       LEFT  JOIN damage_reports dr ON dr.damage_request_id = drr.id
       ORDER BY drr.created_at DESC, drr.id DESC`
    );
    return rows.map(mapDamageRequestRow);
  },

  async listCustomerDamageReportRequests(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
         drr.id,
         p.name                                                                    AS property_name,
         CASE WHEN p.id IS NOT NULL
           THEN CONCAT(p.street_1, ', ', p.city, ', ', p.state)
           ELSE NULL
         END                                                                       AS property_address,
         DATE_FORMAT(drr.start_date, '%Y-%m-%d')                                  AS start_date,
         DATE_FORMAT(drr.end_date,   '%Y-%m-%d')                                  AS end_date,
         drr.event_types_json,
         drr.status,
         drr.notes,
         DATE_FORMAT(drr.created_at, '%Y-%m-%dT%H:%i:%sZ')                       AS created_at,
         dr.id                                                                     AS report_id,
         DATE_FORMAT(dr.sent_at, '%Y-%m-%dT%H:%i:%sZ')                           AS sent_at
       FROM damage_report_requests drr
       LEFT JOIN properties p
              ON p.id = CAST(JSON_UNQUOTE(JSON_EXTRACT(drr.property_ids_json, '$[0]')) AS UNSIGNED)
       LEFT JOIN damage_reports dr ON dr.damage_request_id = drr.id
       WHERE drr.customer_id = ?
       ORDER BY drr.created_at DESC`,
      [context.customerId]
    );
    return rows.map((r) => ({
      id:              r.id as number,
      propertyName:    (r.property_name as string | null) ?? null,
      propertyAddress: (r.property_address as string | null) ?? null,
      startDate:       r.start_date as string,
      endDate:         r.end_date as string,
      eventTypes:      JSON.parse(r.event_types_json ?? '[]') as string[],
      status:          r.status as import('./types').DamageRequestStatus,
      notes:           (r.notes as string | null) ?? null,
      createdAt:       r.created_at as string,
      reportId:        (r.report_id as number | null) ?? null,
      sentAt:          (r.sent_at as string | null) ?? null
    }));
  },

  async updateDamageRequestStatus(id, status) {
    const pool = getArkDashboardPool();
    await pool.query(
      `UPDATE damage_report_requests SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, id]
    );
  },

  async getDamageReportRequestById(id) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
         drr.id,
         drr.customer_id,
         c.name                                                                    AS company_name,
         CONCAT(u.first_name, ' ', u.last_name)                                   AS requested_by_full_name,
         u.email                                                                   AS requested_by_email,
         p.name                                                                    AS property_name,
         CASE WHEN p.id IS NOT NULL
           THEN CONCAT(p.street_1, ', ', p.city, ', ', p.state)
           ELSE NULL
         END                                                                       AS property_address,
         p.street_1                                                                AS property_street,
         p.city                                                                    AS property_city,
         p.state                                                                   AS property_state,
         p.postal_code                                                             AS property_zip,
         CASE
           WHEN p.notes LIKE 'Imported county:%'
             THEN NULLIF(TRIM(SUBSTRING(p.notes, LOCATE(':', p.notes) + 1)), '')
           ELSE NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.advanced_details_json, '$.accParcelStateCounty')), 'null')
         END                                                                       AS property_county,
         c.primary_email                                                           AS customer_email,
         c.primary_phone                                                           AS customer_phone,
         (SELECT pi.storage_path FROM property_images pi WHERE pi.property_id = p.id ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS property_image_path,
         CAST(JSON_UNQUOTE(JSON_EXTRACT(drr.property_ids_json, '$[0]')) AS UNSIGNED) AS property_id,
         DATE_FORMAT(drr.start_date, '%Y-%m-%d')                                  AS start_date,
         DATE_FORMAT(drr.end_date,   '%Y-%m-%d')                                  AS end_date,
         drr.event_types_json,
         drr.status,
         drr.notes,
         DATE_FORMAT(drr.created_at, '%Y-%m-%dT%H:%i:%sZ')                       AS created_at,
         DATE_FORMAT(drr.updated_at, '%Y-%m-%dT%H:%i:%sZ')                       AS updated_at,
         dr.id                                                                     AS report_id
       FROM damage_report_requests drr
       INNER JOIN customers c ON c.id = drr.customer_id
       INNER JOIN users     u ON u.id = drr.requested_by_user_id
       LEFT  JOIN properties p
              ON p.id = CAST(JSON_UNQUOTE(JSON_EXTRACT(drr.property_ids_json, '$[0]')) AS UNSIGNED)
       LEFT  JOIN damage_reports dr ON dr.damage_request_id = drr.id
       WHERE drr.id = ?
       LIMIT 1`,
      [id]
    );
    return rows.length ? mapDamageRequestRow(rows[0]) : null;
  },

  async createDamageReport(input) {
    const pool = getArkDashboardPool();
    const [result] = await pool.query<import('mysql2').ResultSetHeader>(
      `INSERT INTO damage_reports
         (damage_request_id, customer_id, property_id, file_path, file_size_bytes, generated_by_admin_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        input.damageRequestId,
        input.customerId,
        input.propertyId ?? null,
        input.filePath,
        input.fileSizeBytes,
        input.generatedByAdminId
      ]
    );
    return { id: result.insertId };
  },

  async getDamageReportById(reportId) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
         id,
         damage_request_id,
         customer_id,
         property_id,
         file_path,
         file_size_bytes,
         DATE_FORMAT(generated_at,  '%Y-%m-%dT%H:%i:%sZ') AS generated_at,
         generated_by_admin_id,
         DATE_FORMAT(previewed_at,  '%Y-%m-%dT%H:%i:%sZ') AS previewed_at,
         DATE_FORMAT(sent_at,       '%Y-%m-%dT%H:%i:%sZ') AS sent_at,
         status
       FROM damage_reports
       WHERE id = ?
       LIMIT 1`,
      [reportId]
    );
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id:                 r.id as number,
      damageRequestId:    r.damage_request_id as number,
      customerId:         r.customer_id as number,
      propertyId:         (r.property_id as number | null) ?? null,
      filePath:           r.file_path as string,
      fileSizeBytes:      (r.file_size_bytes as number | null) ?? null,
      generatedAt:        r.generated_at as string,
      generatedByAdminId: r.generated_by_admin_id as number,
      previewedAt:        (r.previewed_at as string | null) ?? null,
      sentAt:             (r.sent_at as string | null) ?? null,
      status:             r.status as import('./types').DamageReportStatus
    };
  },

  async stampDamageReportPreviewed(reportId) {
    const pool = getArkDashboardPool();
    await pool.query(
      `UPDATE damage_reports SET previewed_at = NOW() WHERE id = ? AND previewed_at IS NULL`,
      [reportId]
    );
  },

  async stampDamageReportSent(reportId) {
    const pool = getArkDashboardPool();
    await pool.query(
      `UPDATE damage_reports SET sent_at = NOW(), status = 'sent' WHERE id = ?`,
      [reportId]
    );
  },

  async getPropertyEventHistory(propertyId, startDate, endDate, eventTypes) {
    if (!eventTypes.length) return [];
    const pool = getArkDashboardPool();
    const placeholders = eventTypes.map(() => '?').join(', ');
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT
         peh.event_type,
         DATE_FORMAT(peh.event_date, '%Y-%m-%d') AS event_date,
         DATE_FORMAT(peh.event_date, '%H:%i:%s') AS event_time_utc,
         peh.impact_significance,
         peh.severity_probability
       FROM property_event_history peh
       WHERE peh.property_id = ?
         AND peh.event_type IN (${placeholders})
         AND DATE(peh.event_date) >= ?
         AND DATE(peh.event_date) <= ?
       ORDER BY peh.event_date ASC`,
      [propertyId, ...eventTypes, startDate, endDate]
    );
    return rows.map(r => ({
      eventType:           r.event_type as string,
      eventDate:           r.event_date as string,
      eventTimeUtc:        r.event_time_utc as string,
      impactSignificance:  r.impact_significance != null ? parseFloat(r.impact_significance as string) : null,
      severityProbability: (r.severity_probability as number | null) ?? null
    }));
  }
};

export const mysqlDashboardRepository: DashboardRepository = {
  async getMetrics(context) {
    const pool = getArkDashboardPool();
    const [[metrics]] = await pool.query<
      (RowDataPacket & {
        notifications: number | null;
        totalProperties: number | null;
        potentialDamageValuation: number | null;
        portfolioRiskScore: number | null;
        likelyDamagedPercent: number | null;
      })[]
    >(
      `
      SELECT
        (
          CASE
            WHEN (SELECT COUNT(*) FROM alerts ${context ? 'WHERE customer_id = ?' : ''}) > 0
              THEN (SELECT COUNT(*) FROM alerts ${context ? 'WHERE customer_id = ?' : ''})
            ELSE (
              SELECT COUNT(*)
              FROM property_event_history peh_notify
              INNER JOIN properties p_notify ON p_notify.id = peh_notify.property_id
              ${context ? 'WHERE p_notify.customer_id = ?' : ''}
            )
          END
        ) AS notifications,
        (SELECT COUNT(*) FROM properties ${context ? 'WHERE customer_id = ?' : ''}) AS totalProperties,
        (SELECT COALESCE(SUM(COALESCE(valuation_amount, 0)), 0) FROM properties ${context ? 'WHERE customer_id = ?' : ''}) AS potentialDamageValuation,
        (
          SELECT COALESCE(ROUND((AVG(property_scores.property_risk) / 300) * 100), 0)
          FROM (
            SELECT
              peh.property_id,
              AVG(COALESCE(peh.severity_probability, 0) * COALESCE(CAST(peh.impact_significance AS DECIMAL(10,2)), 0)) AS property_risk
            FROM property_event_history peh
            INNER JOIN properties p_scope ON p_scope.id = peh.property_id
            ${context ? 'WHERE p_scope.customer_id = ?' : ''}
            GROUP BY peh.property_id
          ) property_scores
        ) AS portfolioRiskScore,
        (
          SELECT COALESCE(
            ROUND(
              (
                COUNT(DISTINCT peh.property_id) /
                NULLIF((SELECT COUNT(*) FROM properties ${context ? 'WHERE customer_id = ?' : ''}), 0)
              ) * 100
            ),
            0
          )
          FROM property_event_history peh
          INNER JOIN properties p_scope ON p_scope.id = peh.property_id
            ${context ? 'WHERE p_scope.customer_id = ?' : ''}
        ) AS likelyDamagedPercent
    `,
      context ? Array(9).fill(context.customerId) : []
    );

    const portfolioRiskScore = Number(metrics?.portfolioRiskScore ?? 0);
    const ratingScore = portfolioRiskScore * 5;

    return {
      notifications: Number(metrics?.notifications ?? 0),
      totalProperties: Number(metrics?.totalProperties ?? 0),
      potentialDamageValuation: Number(metrics?.potentialDamageValuation ?? 0),
      portfolioRiskScore,
      likelyDamagedPercent: Number(metrics?.likelyDamagedPercent ?? 0),
      portfolioRating:
        ratingScore >= 400 ? 'A' : ratingScore >= 300 ? 'B' : ratingScore >= 200 ? 'C' : ratingScore >= 100 ? 'D' : 'F'
    } satisfies DashboardMetrics;
  },
  async getAtRiskProperties(context) {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<PropertyRow[]>(
      `
        SELECT *
        FROM (
          ${propertyBaseSelect}
          ${whereCustomerClause('p', context)}
        ) atRisk
        WHERE COALESCE(atRisk.riskScore, 0) > 0 OR COALESCE(atRisk.damageProbabilityPercent, 0) > 0
        ORDER BY atRisk.riskScore DESC, atRisk.id DESC
      `
    );
    return rows.map(mapPropertyRow);
  }
};
