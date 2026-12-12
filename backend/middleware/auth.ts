import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '../config/db.js';

export type UserRole = 'ADMIN' | 'DONOR' | 'NGO';

export interface AuthenticatedUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED';
  is_active: boolean;
  reminder_interval_days: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const FALLBACK_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_JWT_SECRET;
}

export function signAuthToken(user: { id: number; email: string; role: UserRole }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: '12h' }
  );
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Provide a valid Bearer token.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Authentication token is empty.' });
      return;
    }

    let decoded: { sub?: number | string; email?: string; role?: UserRole };
    try {
      decoded = jwt.verify(token, getJwtSecret()) as {
        sub?: number | string;
        email?: string;
        role?: UserRole;
      };
    } catch {
      res.status(401).json({ error: 'Session expired or invalid authentication token.' });
      return;
    }

    const userId = Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(401).json({ error: 'Invalid token subject.' });
      return;
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT id, email, full_name, role, verification_status, is_active, reminder_interval_days
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    const row = rows[0];
    if (!row.is_active) {
      res.status(403).json({ error: 'Account is deactivated. Contact an administrator.' });
      return;
    }

    req.user = {
      id: Number(row.id),
      email: String(row.email),
      full_name: String(row.full_name),
      role: row.role as UserRole,
      verification_status: row.verification_status,
      is_active: Boolean(row.is_active),
      reminder_interval_days: Number(row.reminder_interval_days || 3),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export function requireApprovedNgo(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role === 'NGO' && req.user.verification_status !== 'APPROVED') {
    res.status(403).json({
      error: `NGO account verification is currently ${req.user.verification_status}. An administrator must approve your NGO registration before submitting donation requests.`,
    });
    return;
  }
  next();
}
