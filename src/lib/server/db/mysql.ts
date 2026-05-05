import mysql from 'mysql2/promise';
import type { Pool, PoolOptions } from 'mysql2/promise';
import { dataSourceConfig, isDatabaseConfigured } from '$lib/server/config/dataSources';

const buildPoolConfig = (options: {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
}): PoolOptions => {
  return {
    host: options.host,
    port: options.port,
    database: options.database,
    user: options.user,
    password: options.password,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: '+00:00',
    ssl: options.ssl ? {} : undefined
  };
};

let weatherEnginePool: Pool | null = null;
let arkDashboardPool: Pool | null = null;

const getOrCreatePool = (
  current: Pool | null,
  key: 'weatherEngine' | 'arkDashboard'
): Pool => {
  if (current) {
    return current;
  }

  const config = dataSourceConfig[key];

  if (!isDatabaseConfigured(config)) {
    throw new Error(`${key} database is not fully configured. Add the required environment variables before enabling MySQL mode.`);
  }

  return mysql.createPool(buildPoolConfig(config));
};

export const getWeatherEnginePool = (): Pool => {
  weatherEnginePool = getOrCreatePool(weatherEnginePool, 'weatherEngine');
  return weatherEnginePool;
};

export const getArkDashboardPool = (): Pool => {
  arkDashboardPool = getOrCreatePool(arkDashboardPool, 'arkDashboard');
  return arkDashboardPool;
};
