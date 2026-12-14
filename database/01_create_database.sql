-- ============================================================================
-- RePlate - Database Creation Script
-- Target RDBMS: MySQL 8.0+
-- Department of Artificial Intelligence and Machine Learning (DBMS PBL)
-- ============================================================================

-- IF NOT EXISTS means this is safe to run even if the database already exists.
CREATE DATABASE IF NOT EXISTS replate
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE replate;

-- Optional dedicated application user setup (adjust host & password before running in production):
-- CREATE USER IF NOT EXISTS 'food_app_user'@'%' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
-- GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON replate.* TO 'food_app_user'@'%';
-- FLUSH PRIVILEGES;
