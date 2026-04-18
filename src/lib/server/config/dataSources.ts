import { env } from '$env/dynamic/private';

export type RepositoryMode = 'mock' | 'mysql';

export interface DatabaseConnectionConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
}

export interface DataSourceConfig {
  repositoryMode: RepositoryMode;
  weatherEngine: DatabaseConnectionConfig;
  arkDashboard: DatabaseConnectionConfig;
}

const parsePort = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseBoolean = (value: string | undefined, fallback = false): boolean => {
  if (!value) {
    return fallback;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const readMode = (): RepositoryMode => {
  return env.ARK_REPOSITORY_MODE === 'mysql' ? 'mysql' : 'mock';
};

const readDatabaseConfig = (prefix: 'WEATHER_DB' | 'ARK_DB', fallbackName: string): DatabaseConnectionConfig => {
  return {
    host: env[`${prefix}_HOST`] || '127.0.0.1',
    port: parsePort(env[`${prefix}_PORT`], 3306),
    database: env[`${prefix}_NAME`] || fallbackName,
    user: env[`${prefix}_USER`] || '',
    password: env[`${prefix}_PASSWORD`] || '',
    ssl: parseBoolean(env[`${prefix}_SSL`], false)
  };
};

export const dataSourceConfig: DataSourceConfig = {
  repositoryMode: readMode(),
  weatherEngine: readDatabaseConfig('WEATHER_DB', 'ark_forecast'),
  arkDashboard: readDatabaseConfig('ARK_DB', 'ark_dashboard')
};

export const isDatabaseConfigured = (config: DatabaseConnectionConfig): boolean => {
  return Boolean(config.host && config.database && config.user && config.password);
};
