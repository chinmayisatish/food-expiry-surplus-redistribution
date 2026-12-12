-- ============================================================================
-- Food Expiry and Surplus Redistribution - Database Creation Script
-- Target RDBMS: MySQL 8.0+
-- Department of Artificial Intelligence and Machine Learning (DBMS PBL)
-- ============================================================================

-- Match the database name below with your DB_NAME environment variable
-- (e.g., food_redistribution_db or replate).
CREATE DATABASE IF NOT EXISTS food_redistribution_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Also supported if DB_NAME=replate:
-- CREATE DATABASE IF NOT EXISTS replate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Optional dedicated application user setup (adjust host & password before running in production):
-- CREATE USER IF NOT EXISTS 'food_app_user'@'%' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
-- GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON food_redistribution_db.* TO 'food_app_user'@'%';
-- FLUSH PRIVILEGES;
