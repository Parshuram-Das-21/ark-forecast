import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import {
  weatherEngineRepository,
  type WeatherEngineSourceCustomer,
  type WeatherEngineSourceEvent,
  type WeatherEngineSourceProperty
} from '$lib/server/repositories/weatherEngineRepository';

interface OnboardingPreview {
  sourceCustomer: WeatherEngineSourceCustomer;
  properties: WeatherEngineSourceProperty[];
  eventCount: number;
}

interface ImportResult {
  customerId: number;
  userId: number;
  propertyCount: number;
  eventCount: number;
}

interface BatchImportResult {
  runId: number;
  processedCount: number;
  importedCount: number;
  failedCount: number;
  results: Array<
    | {
        sourceUserId: number;
        ok: true;
        result: ImportResult;
      }
    | {
        sourceUserId: number;
        ok: false;
        error: string;
      }
  >;
}

type ExistingRow = RowDataPacket & { id: number };

const splitStreet = (address: string | null): string => {
  return address?.trim() || 'Imported Property';
};

const buildCustomerName = (source: WeatherEngineSourceCustomer): string => {
  const fullName = `${source.firstName} ${source.lastName}`.trim();
  return fullName || source.email || `Customer ${source.userId}`;
};

const buildAccountCode = (source: WeatherEngineSourceCustomer): string => {
  return `WE-${source.userId}`;
};

const toMysqlDateTime = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString().slice(0, 19).replace('T', ' ');
};

const upsertWeatherLink = async (
  connection: PoolConnection,
  entityType: 'customer' | 'user' | 'property' | 'event',
  dashboardEntityId: number,
  weatherEngineEntityId: number,
  sourceTable: string
) => {
  await connection.query(
    `
      INSERT INTO weather_engine_links (
        entity_type,
        dashboard_entity_id,
        weather_engine_entity_id,
        source_table,
        link_status
      ) VALUES (?, ?, ?, ?, 'active')
      ON DUPLICATE KEY UPDATE
        link_status = VALUES(link_status),
        updated_at = CURRENT_TIMESTAMP
    `,
    [entityType, dashboardEntityId, weatherEngineEntityId, sourceTable]
  );
};

const findOrCreateCustomer = async (connection: PoolConnection, source: WeatherEngineSourceCustomer): Promise<number> => {
  const [existingRows] = await connection.query<ExistingRow[]>(
    `SELECT id FROM customers WHERE weather_engine_user_id = ? LIMIT 1`,
    [source.userId]
  );

  if (existingRows[0]) {
    await connection.query(
      `
        UPDATE customers
        SET
          name = ?,
          account_code = ?,
          status = 'active',
          primary_email = ?,
          primary_phone = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [buildCustomerName(source), buildAccountCode(source), source.email, source.workPhone ?? source.homePhone, existingRows[0].id]
    );

    return existingRows[0].id;
  }

  const [result] = await connection.query<ResultSetHeader>(
    `
      INSERT INTO customers (
        name,
        account_code,
        status,
        primary_email,
        primary_phone,
        weather_engine_user_id
      ) VALUES (?, ?, 'active', ?, ?, ?)
    `,
    [buildCustomerName(source), buildAccountCode(source), source.email, source.workPhone ?? source.homePhone, source.userId]
  );

  return result.insertId;
};

const findOrCreateUser = async (
  connection: PoolConnection,
  customerId: number,
  source: WeatherEngineSourceCustomer
): Promise<number> => {
  const [existingRows] = await connection.query<ExistingRow[]>(
    `SELECT id FROM users WHERE weather_engine_user_id = ? LIMIT 1`,
    [source.userId]
  );

  if (existingRows[0]) {
    await connection.query(
      `
        UPDATE users
        SET
          customer_id = ?,
          first_name = ?,
          last_name = ?,
          email = ?,
          phone = ?,
          role = 'Admin',
          status = 'active',
          is_primary_contact = 1,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [customerId, source.firstName, source.lastName, source.email, source.workPhone ?? source.homePhone, existingRows[0].id]
    );

    return existingRows[0].id;
  }

  const [result] = await connection.query<ResultSetHeader>(
    `
      INSERT INTO users (
        customer_id,
        weather_engine_user_id,
        first_name,
        last_name,
        email,
        phone,
        title,
        role,
        status,
        is_primary_contact
      ) VALUES (?, ?, ?, ?, ?, ?, '', 'Admin', 'active', 1)
    `,
    [customerId, source.userId, source.firstName, source.lastName, source.email, source.workPhone ?? source.homePhone]
  );

  return result.insertId;
};

const findOrCreateProperty = async (
  connection: PoolConnection,
  customerId: number,
  property: WeatherEngineSourceProperty
): Promise<number> => {
  const [existingRows] = await connection.query<ExistingRow[]>(
    `SELECT id FROM properties WHERE customer_id = ? AND weather_engine_property_id = ? LIMIT 1`,
    [customerId, property.propertyId]
  );

  const propertyName = property.address?.trim() || `Property ${property.propertyId}`;

  if (existingRows[0]) {
    await connection.query(
      `
        UPDATE properties
        SET
          name = ?,
          street_1 = ?,
          city = ?,
          state = ?,
          postal_code = ?,
          latitude = ?,
          longitude = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [
        propertyName,
        splitStreet(property.address),
        property.city,
        property.state,
        property.postalCode,
        property.latitude,
        property.longitude,
        existingRows[0].id
      ]
    );

    return existingRows[0].id;
  }

  const [result] = await connection.query<ResultSetHeader>(
    `
      INSERT INTO properties (
        customer_id,
        weather_engine_property_id,
        name,
        street_1,
        city,
        state,
        country,
        postal_code,
        latitude,
        longitude,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, 'United States', ?, ?, ?, ?)
    `,
    [
      customerId,
      property.propertyId,
      propertyName,
      splitStreet(property.address),
      property.city,
      property.state,
      property.postalCode,
      property.latitude,
      property.longitude,
      property.county ? `Imported county: ${property.county}` : null
    ]
  );

  return result.insertId;
};

const upsertEventHistory = async (
  connection: PoolConnection,
  dashboardPropertyId: number,
  event: WeatherEngineSourceEvent
) => {
  await connection.query(
    `
      INSERT INTO property_event_history (
        property_id,
        weather_engine_event_id,
        event_type,
        event_date,
        severity_probability,
        impact_significance,
        source_payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, JSON_OBJECT('latitude', ?, 'longitude', ?))
      ON DUPLICATE KEY UPDATE
        event_type = VALUES(event_type),
        event_date = VALUES(event_date),
        severity_probability = VALUES(severity_probability),
        impact_significance = VALUES(impact_significance),
        source_payload_json = VALUES(source_payload_json)
    `,
    [
      dashboardPropertyId,
      event.eventId,
      event.eventType,
      toMysqlDateTime(event.eventDate),
      event.severityProbability,
      event.impactSignificance,
      event.latitude,
      event.longitude
    ]
  );
};

export const customerOnboardingService = {
  async previewConvertibleCustomers(limit = 25): Promise<OnboardingPreview[]> {
    const customers = await weatherEngineRepository.listConvertibleCustomers(limit);

    return Promise.all(
      customers.map(async (sourceCustomer) => {
        const [properties, events] = await Promise.all([
          weatherEngineRepository.listPropertiesForUser(sourceCustomer.userId),
          weatherEngineRepository.listEventsForUserProperties(sourceCustomer.userId)
        ]);

        return {
          sourceCustomer,
          properties,
          eventCount: events.length
        };
      })
    );
  },

  async importCustomer(sourceUserId: number): Promise<ImportResult> {
    const [sourceCustomer, sourceProperties, sourceEvents] = await Promise.all([
      weatherEngineRepository.getCustomerById(sourceUserId),
      weatherEngineRepository.listPropertiesForUser(sourceUserId),
      weatherEngineRepository.listEventsForUserProperties(sourceUserId)
    ]);

    if (!sourceCustomer) {
      throw new Error(`Weather engine customer ${sourceUserId} was not found or is not convertible.`);
    }

    const arkPool = getArkDashboardPool();
    const connection = await arkPool.getConnection();

    try {
      await connection.beginTransaction();

      const customerId = await findOrCreateCustomer(connection, sourceCustomer);
      const userId = await findOrCreateUser(connection, customerId, sourceCustomer);

      await upsertWeatherLink(connection, 'customer', customerId, sourceCustomer.userId, 'user_entity');
      await upsertWeatherLink(connection, 'user', userId, sourceCustomer.userId, 'user_entity');

      const propertyIdMap = new Map<number, number>();

      for (const sourceProperty of sourceProperties) {
        const dashboardPropertyId = await findOrCreateProperty(connection, customerId, sourceProperty);
        propertyIdMap.set(sourceProperty.propertyId, dashboardPropertyId);
        await upsertWeatherLink(connection, 'property', dashboardPropertyId, sourceProperty.propertyId, 'property_entity');
      }

      for (const sourceEvent of sourceEvents) {
        const dashboardPropertyId = propertyIdMap.get(sourceEvent.propertyId);
        if (!dashboardPropertyId) {
          continue;
        }

        await upsertEventHistory(connection, dashboardPropertyId, sourceEvent);
      }

      await connection.query(
        `
          INSERT INTO audit_logs (
            customer_id,
            user_id,
            entity_type,
            entity_id,
            action,
            payload_json
          ) VALUES (?, ?, 'customer', ?, 'weather_engine_import', JSON_OBJECT('source_user_id', ?, 'property_count', ?, 'event_count', ?))
        `,
        [customerId, userId, customerId, sourceCustomer.userId, sourceProperties.length, sourceEvents.length]
      );

      await connection.commit();

      return {
        customerId,
        userId,
        propertyCount: sourceProperties.length,
        eventCount: sourceEvents.length
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async importConvertibleCustomers(limit = 25): Promise<BatchImportResult> {
    const arkPool = getArkDashboardPool();
    const [runInsert] = await arkPool.query<ResultSetHeader>(
      `
        INSERT INTO sync_runs (
          job_name,
          status,
          started_at,
          processed_count,
          failed_count,
          notes
        ) VALUES ('weather_engine_customer_import', 'running', CURRENT_TIMESTAMP, 0, 0, ?)
      `,
      [`Batch import requested with limit ${limit}`]
    );

    const runId = runInsert.insertId;
    const convertibleCustomers = await weatherEngineRepository.listConvertibleCustomers(limit);
    const results: BatchImportResult['results'] = [];

    let importedCount = 0;
    let failedCount = 0;

    for (const sourceCustomer of convertibleCustomers) {
      try {
        const result = await this.importCustomer(sourceCustomer.userId);
        importedCount += 1;
        results.push({
          sourceUserId: sourceCustomer.userId,
          ok: true,
          result
        });
      } catch (error) {
        failedCount += 1;
        results.push({
          sourceUserId: sourceCustomer.userId,
          ok: false,
          error: error instanceof Error ? error.message : 'Unknown import error'
        });
      }
    }

    await arkPool.query(
      `
        UPDATE sync_runs
        SET
          status = ?,
          finished_at = CURRENT_TIMESTAMP,
          processed_count = ?,
          failed_count = ?,
          notes = ?
        WHERE id = ?
      `,
      [
        failedCount > 0 ? 'failed' : 'succeeded',
        convertibleCustomers.length,
        failedCount,
        `Imported ${importedCount} weather engine customers into Ark dashboard.`,
        runId
      ]
    );

    return {
      runId,
      processedCount: convertibleCustomers.length,
      importedCount,
      failedCount,
      results
    };
  }
};
