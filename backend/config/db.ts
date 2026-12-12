import mysql, { Pool, PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

export class DbUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'DB_UNAVAILABLE';
  public readonly missingEnv: string[];

  constructor(message: string, missingEnv: string[] = []) {
    super(message);
    this.name = 'DbUnavailableError';
    this.missingEnv = missingEnv;
  }
}

export interface DatabaseHealth {
  connected: boolean;
  schemaReady: boolean;
  status: 'connected' | 'schema_incomplete' | 'pending_configuration' | 'connection_error';
  database: string | null;
  host: string | null;
  tableCount: number;
  expectedTableCount: number;
  missingTables: string[];
  missingEnv: string[];
  message: string;
}

const EXPECTED_TABLES = [
  'users',
  'donor_profiles',
  'ngo_profiles',
  'food_categories',
  'food_products',
  'surplus_listings',
  'donation_centres',
  'donation_requests',
  'redistribution_records',
  'notifications',
  'expiry_alerts',
  'admin_activity_logs',
];

let pool: Pool | null = null;
let lastConfigSignature = '';

function parseMysqlUrl(rawUrl: string) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'mysql:' && u.protocol !== 'mysql2:') return null;
    return {
      host: u.hostname || '',
      port: Number(u.port || 3306),
      database: u.pathname ? u.pathname.replace(/^\//, '') : '',
      user: u.username ? decodeURIComponent(u.username) : '',
      password: u.password ? decodeURIComponent(u.password) : '',
    };
  } catch {
    return null;
  }
}

function getDbConfig() {
  const rawHost = process.env.DB_HOST?.trim() || '';
  const urlCandidate =
    (rawHost.startsWith('mysql://') || rawHost.startsWith('mysql2://') ? rawHost : '') ||
    process.env.DATABASE_URL?.trim() ||
    process.env.MYSQL_URL?.trim() ||
    '';
  const parsedUrl = urlCandidate ? parseMysqlUrl(urlCandidate) : null;

  const host = (rawHost.startsWith('mysql://') || rawHost.startsWith('mysql2://') ? '' : rawHost) || parsedUrl?.host || '';
  const port = Number(process.env.DB_PORT || parsedUrl?.port || 3306);
  const database = process.env.DB_NAME?.trim() || parsedUrl?.database || '';
  const user = process.env.DB_USER?.trim() || parsedUrl?.user || '';
  const password = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : parsedUrl?.password;
  const sslEnabled = process.env.DB_SSL === 'true' || process.env.DB_SSL === '1';

  const rawLimitStr = process.env.DB_CONNECTION_LIMIT?.trim();
  const parsedLimit = rawLimitStr ? Number(rawLimitStr) : 10;
  const hasInvalidConnLimit = Boolean(rawLimitStr && (!Number.isFinite(parsedLimit) || parsedLimit <= 0));
  const connectionLimit = !hasInvalidConnLimit && parsedLimit > 0 ? Math.min(100, Math.floor(parsedLimit)) : 10;

  const missingEnv: string[] = [];
  if (!host) missingEnv.push('DB_HOST');
  if (!database) missingEnv.push('DB_NAME');
  if (!user) missingEnv.push('DB_USER');
  if (password === undefined) missingEnv.push('DB_PASSWORD');

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    database,
    user,
    password: password ?? '',
    sslEnabled,
    connectionLimit,
    hasInvalidConnLimit,
    missingEnv,
  };
}

const TRANSIENT_OR_CONN_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ECONNRESET',
  'PROTOCOL_CONNECTION_LOST',
  'HANDSHAKE_SSL_ERROR',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
]);

export function getPool(): Pool {
  const cfg = getDbConfig();
  if (cfg.missingEnv.length > 0) {
    throw new DbUnavailableError(
      `MySQL connection is pending configuration. Missing environment variables: ${cfg.missingEnv.join(', ')}`,
      cfg.missingEnv
    );
  }

  const signature = `${cfg.host}:${cfg.port}:${cfg.database}:${cfg.user}:${cfg.sslEnabled}:${cfg.connectionLimit}`;
  if (!pool || signature !== lastConfigSignature) {
    if (pool) {
      pool.end().catch(() => undefined);
    }
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      waitForConnections: true,
      connectionLimit: cfg.connectionLimit,
      queueLimit: 0,
      connectTimeout: 10000,
      namedPlaceholders: false,
      decimalNumbers: true,
      dateStrings: ['DATE'],
      ssl: cfg.sslEnabled
        ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
        : undefined,
    });
    lastConfigSignature = signature;
  }

  return pool;
}

export async function query<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  try {
    const activePool = getPool();
    const [rows] = await activePool.execute<T>(sql, params as Parameters<Pool['execute']>[1]);
    return rows;
  } catch (err: unknown) {
    if (err instanceof DbUnavailableError) {
      throw err;
    }
    const mysqlErr = err as { code?: string; message?: string };
    if (mysqlErr.code && TRANSIENT_OR_CONN_CODES.has(mysqlErr.code)) {
      throw new DbUnavailableError(
        `MySQL connection failed (${mysqlErr.code}): ${mysqlErr.message || 'Unable to reach MySQL server'}`
      );
    }
    throw err;
  }
}

export async function execute(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  try {
    const activePool = getPool();
    const [result] = await activePool.execute<ResultSetHeader>(sql, params as Parameters<Pool['execute']>[1]);
    return result;
  } catch (err: unknown) {
    if (err instanceof DbUnavailableError) {
      throw err;
    }
    const mysqlErr = err as { code?: string; message?: string };
    if (mysqlErr.code && TRANSIENT_OR_CONN_CODES.has(mysqlErr.code)) {
      throw new DbUnavailableError(
        `MySQL connection failed (${mysqlErr.code}): ${mysqlErr.message || 'Unable to reach MySQL server'}`
      );
    }
    throw err;
  }
}

export async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const activePool = getPool();
  let conn: PoolConnection;
  try {
    conn = await activePool.getConnection();
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string; message?: string };
    throw new DbUnavailableError(
      `Unable to open MySQL transaction connection (${mysqlErr.code || 'CONN_ERROR'}): ${mysqlErr.message || 'Database unreachable'}`
    );
  }

  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const cfg = getDbConfig();
  if (cfg.missingEnv.length > 0) {
    return {
      connected: false,
      schemaReady: false,
      status: 'pending_configuration',
      database: cfg.database || null,
      host: cfg.host || null,
      tableCount: 0,
      expectedTableCount: EXPECTED_TABLES.length,
      missingTables: EXPECTED_TABLES,
      missingEnv: cfg.missingEnv,
      message: `MySQL connection is pending configuration. Set ${cfg.missingEnv.join(', ')} in environment variables, then run database/schema.sql.`,
    };
  }

  try {
    const activePool = getPool();
    await activePool.query('SELECT 1 AS ok');

    const [tableRows] = await activePool.execute<RowDataPacket[]>(
      `SELECT TABLE_NAME
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [cfg.database]
    );

    const presentTables = new Set(
      tableRows.map((row) => String(row.TABLE_NAME || row.table_name).toLowerCase())
    );
    const missingTables = EXPECTED_TABLES.filter((t) => !presentTables.has(t));

    if (missingTables.length > 0) {
      return {
        connected: true,
        schemaReady: false,
        status: 'schema_incomplete',
        database: cfg.database,
        host: cfg.host,
        tableCount: EXPECTED_TABLES.length - missingTables.length,
        expectedTableCount: EXPECTED_TABLES.length,
        missingTables,
        missingEnv: [],
        message: `Connected to MySQL, but ${missingTables.length} required table(s) are missing. Execute database/schema.sql and database/views_procedures_triggers.sql.`,
      };
    }

    return {
      connected: true,
      schemaReady: true,
      status: 'connected',
      database: cfg.database,
      host: cfg.host,
      tableCount: EXPECTED_TABLES.length,
      expectedTableCount: EXPECTED_TABLES.length,
      missingTables: [],
      missingEnv: [],
      message: `Connected to MySQL 8.0 (${cfg.database}) with all 12 relational tables verified.`,
    };
  } catch (err: unknown) {
    const mysqlErr = err as { code?: string; message?: string };
    const msg = mysqlErr.message || 'Unknown MySQL connection error';
    const isLocalRefused =
      mysqlErr.code === 'ECONNREFUSED' &&
      (cfg.host === '127.0.0.1' || cfg.host === 'localhost' || cfg.host === '::1');
    const limitNote = cfg.hasInvalidConnLimit
      ? ' Note: DB_CONNECTION_LIMIT must be a numeric pool size (e.g. 10), not a connection URL.'
      : '';

    return {
      connected: false,
      schemaReady: false,
      status: 'connection_error',
      database: cfg.database || null,
      host: cfg.host || null,
      tableCount: 0,
      expectedTableCount: EXPECTED_TABLES.length,
      missingTables: EXPECTED_TABLES,
      missingEnv: [],
      message: isLocalRefused
        ? `Cannot reach MySQL at ${cfg.host}:${cfg.port} from this cloud preview container (127.0.0.1 points to the cloud container, not your PC). Use a reachable cloud MySQL DB_HOST (e.g. Aiven/Railway/TiDB/Cloud SQL) or run locally on your machine.${limitNote}`
        : `MySQL connection error: ${msg}${limitNote}`,
    };
  }
}
