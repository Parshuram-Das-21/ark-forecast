import { dataSourceConfig } from '$lib/server/config/dataSources';
import {
  mockAlertRepository,
  mockDashboardRepository,
  mockPropertyRepository,
  mockServiceRequestRepository,
  mockUserRepository
} from '$lib/server/repositories/mock';
import {
  mysqlAlertRepository,
  mysqlDashboardRepository,
  mysqlPropertyRepository,
  mysqlServiceRequestRepository,
  mysqlUserRepository
} from '$lib/server/repositories/mysql';

const isMysqlMode = dataSourceConfig.repositoryMode === 'mysql';

export const alertRepository = isMysqlMode ? mysqlAlertRepository : mockAlertRepository;
export const dashboardRepository = isMysqlMode ? mysqlDashboardRepository : mockDashboardRepository;
export const propertyRepository = isMysqlMode ? mysqlPropertyRepository : mockPropertyRepository;
export const serviceRequestRepository = isMysqlMode
  ? mysqlServiceRequestRepository
  : mockServiceRequestRepository;
export const userRepository = isMysqlMode ? mysqlUserRepository : mockUserRepository;
