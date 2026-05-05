CREATE DATABASE IF NOT EXISTS ark_dashboard;
CREATE DATABASE IF NOT EXISTS ark_forecast;
GRANT ALL PRIVILEGES ON ark_dashboard.* TO 'arkuser'@'%';
GRANT ALL PRIVILEGES ON ark_forecast.* TO 'arkuser'@'%';
FLUSH PRIVILEGES;
