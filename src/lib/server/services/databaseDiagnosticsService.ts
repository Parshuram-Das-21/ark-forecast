import type { RowDataPacket } from 'mysql2/promise';
import { dataSourceConfig, isDatabaseConfigured, type DatabaseConnectionConfig } from '$lib/server/config/dataSources';
import { getArkDashboardPool, getWeatherEnginePool } from '$lib/server/db/mysql';

interface DatabaseSnapshot {
  host: string;
  port: number;
  database: string;
  user: string;
  ssl: boolean;
}

interface DatabaseDiagnostics {
  configured: boolean;
  connected: boolean;
  error: string | null;
  snapshot: DatabaseSnapshot;
  tables: {
    required: string[];
    found: string[];
    missing: string[];
  };
}

interface SystemDiagnostics {
  repositoryMode: 'mock' | 'mysql';
  weatherEngine: DatabaseDiagnostics;
  arkDashboard: DatabaseDiagnostics;
}

type TableRow = RowDataPacket & {
  tableName: string;
};

const snapshotConfig = (config: DatabaseConnectionConfig): DatabaseSnapshot => ({
  host: config.host,
  port: config.port,
  database: config.database,
  user: config.user,
  ssl: config.ssl
});

const loadTableNames = async (
  poolFactory: () => ReturnType<typeof getArkDashboardPool>,
  config: DatabaseConnectionConfig
): Promise<string[]> => {
  const pool = poolFactory();
  const [rows] = await pool.query<TableRow[]>(
    `
      SELECT TABLE_NAME AS tableName
      FROM information_schema.tables
      WHERE table_schema = ?
    `,
    [config.database]
  );

  return rows.map((row) => row.tableName);
};

const buildDiagnostics = async (
  config: DatabaseConnectionConfig,
  poolFactory: () => ReturnType<typeof getArkDashboardPool>,
  requiredTables: string[]
): Promise<DatabaseDiagnostics> => {
  const configured = isDatabaseConfigured(config);

  if (!configured) {
    return {
      configured: false,
      connected: false,
      error: 'Database credentials are incomplete.',
      snapshot: snapshotConfig(config),
      tables: {
        required: requiredTables,
        found: [],
        missing: requiredTables
      }
    };
  }

  try {
    const pool = poolFactory();
    await pool.query('SELECT 1');
    const found = await loadTableNames(poolFactory, config);
    const missing = requiredTables.filter((table) => !found.includes(table));

    return {
      configured: true,
      connected: true,
      error: null,
      snapshot: snapshotConfig(config),
      tables: {
        required: requiredTables,
        found,
        missing
      }
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      error: error instanceof Error ? error.message : 'Unknown database connection error',
      snapshot: snapshotConfig(config),
      tables: {
        required: requiredTables,
        found: [],
        missing: requiredTables
      }
    };
  }
};

export const databaseDiagnosticsService = {
  async getSystemDiagnostics(): Promise<SystemDiagnostics> {
    const weatherEngineRequiredTables = [
      'user_entity',
      'property_entity',
      'user_property',
      'event_property',
      'event_log'
    ];

    const arkDashboardRequiredTables = [
      'customers',
      'users',
      'properties',
      'weather_engine_links',
      'property_event_history',
      'sync_runs',
      'audit_logs'
    ];

    const [weatherEngine, arkDashboard] = await Promise.all([
      buildDiagnostics(dataSourceConfig.weatherEngine, getWeatherEnginePool, weatherEngineRequiredTables),
      buildDiagnostics(dataSourceConfig.arkDashboard, getArkDashboardPool, arkDashboardRequiredTables)
    ]);

    return {
      repositoryMode: dataSourceConfig.repositoryMode,
      weatherEngine,
      arkDashboard
    };
  }
};
