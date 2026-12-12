-- ============================================================================
-- Food Expiry and Surplus Redistribution - Database Creation Script
-- Target RDBMS: MySQL 8.0+
-- Department of Artificial Intelligence and Machine Learning (DBMS PBL)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS food_redistribution_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE food_redistribution_db;

-- Optional dedicated application user setup (adjust host & password before running in production):
-- CREATE USER IF NOT EXISTS 'food_app_user'@'%' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
-- GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON food_redistribution_db.* TO 'food_app_user'@'%';
-- FLUSH PRIVILEGES;
