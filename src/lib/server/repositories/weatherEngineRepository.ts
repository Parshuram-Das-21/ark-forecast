import type { RowDataPacket } from 'mysql2/promise';
import { getWeatherEnginePool } from '$lib/server/db/mysql';

export interface WeatherEngineSourceCustomer {
  userId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  homePhone: string | null;
  workPhone: string | null;
  userType: 'customer' | 'prospect' | 'repeated_prospect';
  createdAt: string;
  propertyCount: number;
}

export interface WeatherEngineSourceProperty {
  propertyId: number;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  county: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface WeatherEngineSourceEvent {
  eventId: number;
  propertyId: number;
  eventDate: string | null;
  eventType: string | null;
  severityProbability: number | null;
  impactSignificance: string | null;
  latitude: number | null;
  longitude: number | null;
}

type SourceCustomerRow = RowDataPacket & {
  userId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  homePhone: string | null;
  workPhone: string | null;
  userType: 'customer' | 'prospect' | 'repeated_prospect';
  createdAt: string;
  propertyCount: number;
};

type SourcePropertyRow = RowDataPacket & {
  propertyId: number;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  county: string | null;
  latitude: number | null;
  longitude: number | null;
};

type SourceEventRow = RowDataPacket & {
  eventId: number;
  propertyId: number;
  eventDate: string | null;
  eventType: string | null;
  severityProbability: number | null;
  impactSignificance: string | null;
  latitude: number | null;
  longitude: number | null;
};

const mapSourceCustomer = (row: SourceCustomerRow): WeatherEngineSourceCustomer => ({
  userId: row.userId,
  firstName: row.firstName,
  lastName: row.lastName,
  email: row.email,
  homePhone: row.homePhone,
  workPhone: row.workPhone,
  userType: row.userType,
  createdAt: row.createdAt,
  propertyCount: Number(row.propertyCount ?? 0)
});

export const weatherEngineRepository = {
  async listConvertibleCustomers(limit = 50): Promise<WeatherEngineSourceCustomer[]> {
    const pool = getWeatherEnginePool();
    const [rows] = await pool.query<SourceCustomerRow[]>(
      `
        SELECT
          u.id AS userId,
          u.first_name AS firstName,
          u.last_name AS lastName,
          u.email,
          u.home_phone AS homePhone,
          u.work_phone AS workPhone,
          u.user_type AS userType,
          DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt,
          COUNT(up.property_id) AS propertyCount
        FROM user_entity u
        LEFT JOIN user_property up ON up.user_id = u.id
        WHERE u.user_type = 'customer'
        GROUP BY
          u.id,
          u.first_name,
          u.last_name,
          u.email,
          u.home_phone,
          u.work_phone,
          u.user_type,
          u.created_at
        ORDER BY u.created_at DESC, u.id DESC
        LIMIT ?
      `,
      [limit]
    );

    return rows.map(mapSourceCustomer);
  },

  async getCustomerById(userId: number): Promise<WeatherEngineSourceCustomer | null> {
    const pool = getWeatherEnginePool();
    const [rows] = await pool.query<SourceCustomerRow[]>(
      `
        SELECT
          u.id AS userId,
          u.first_name AS firstName,
          u.last_name AS lastName,
          u.email,
          u.home_phone AS homePhone,
          u.work_phone AS workPhone,
          u.user_type AS userType,
          DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%sZ') AS createdAt,
          COUNT(up.property_id) AS propertyCount
        FROM user_entity u
        LEFT JOIN user_property up ON up.user_id = u.id
        WHERE u.id = ? AND u.user_type = 'customer'
        GROUP BY
          u.id,
          u.first_name,
          u.last_name,
          u.email,
          u.home_phone,
          u.work_phone,
          u.user_type,
          u.created_at
        LIMIT 1
      `,
      [userId]
    );

    return rows[0] ? mapSourceCustomer(rows[0]) : null;
  },

  async listPropertiesForUser(userId: number): Promise<WeatherEngineSourceProperty[]> {
    const pool = getWeatherEnginePool();
    const [rows] = await pool.query<SourcePropertyRow[]>(
      `
        SELECT
          p.id AS propertyId,
          p.address,
          p.city,
          p.state,
          p.postal_code AS postalCode,
          p.county,
          p.latitude,
          p.longitude
        FROM user_property up
        INNER JOIN property_entity p ON p.id = up.property_id
        WHERE up.user_id = ?
        ORDER BY p.id ASC
      `,
      [userId]
    );

    return rows.map((row) => ({
      propertyId: row.propertyId,
      address: row.address,
      city: row.city,
      state: row.state,
      postalCode: row.postalCode,
      county: row.county,
      latitude: row.latitude,
      longitude: row.longitude
    }));
  },

  async listEventsForUserProperties(userId: number): Promise<WeatherEngineSourceEvent[]> {
    const pool = getWeatherEnginePool();
    const [rows] = await pool.query<SourceEventRow[]>(
      `
        SELECT
          ep.event_log_id AS eventId,
          ep.property_id AS propertyId,
          DATE_FORMAT(el.event_date, '%Y-%m-%dT%H:%i:%sZ') AS eventDate,
          el.event_type AS eventType,
          el.severity_probability AS severityProbability,
          el.impact_significance AS impactSignificance,
          el.latitude,
          el.longitude
        FROM user_property up
        INNER JOIN event_property ep ON ep.property_id = up.property_id
        INNER JOIN event_log el ON el.id = ep.event_log_id
        WHERE up.user_id = ?
        ORDER BY el.event_date DESC, ep.event_log_id DESC
      `,
      [userId]
    );

    return rows.map((row) => ({
      eventId: row.eventId,
      propertyId: row.propertyId,
      eventDate: row.eventDate,
      eventType: row.eventType,
      severityProbability: row.severityProbability,
      impactSignificance: row.impactSignificance,
      latitude: row.latitude,
      longitude: row.longitude
    }));
  }
};
