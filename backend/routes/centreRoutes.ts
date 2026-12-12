import { Router, Response, NextFunction } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { query, withTransaction } from '../config/db.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/centres', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { city, pin_code, q, cold_storage } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user.role !== 'ADMIN') {
      conditions.push('dc.is_active = 1');
    }
    if (city && String(city).trim()) {
      conditions.push('LOWER(dc.city) LIKE ?');
      params.push(`%${String(city).trim().toLowerCase()}%`);
    }
    if (pin_code && String(pin_code).trim()) {
      conditions.push('dc.pin_code LIKE ?');
      params.push(`%${String(pin_code).trim()}%`);
    }
    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      conditions.push('(dc.centre_name LIKE ? OR dc.address LIKE ? OR dc.city LIKE ? OR dc.pin_code LIKE ?)');
      params.push(term, term, term, term);
    }
    if (cold_storage === '1') {
      conditions.push('dc.cold_storage_available = 1');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const centres = await query<RowDataPacket[]>(
      `SELECT
         dc.*,
         COUNT(rr.id) AS total_handovers,
         COALESCE(SUM(rr.allocated_quantity), 0) AS total_routed_quantity
       FROM donation_centres dc
       LEFT JOIN redistribution_records rr ON dc.id = rr.donation_centre_id
       ${whereClause}
       GROUP BY dc.id
       ORDER BY dc.is_active DESC, dc.city ASC, dc.centre_name ASC`,
      params
    );

    res.json({ centres });
  } catch (err) {
    next(err);
  }
});

router.post('/centres', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const {
      centre_name,
      address,
      city,
      state,
      pin_code,
      contact_person,
      contact_phone,
      contact_email,
      operating_hours,
      cold_storage_available,
      capacity_kg,
    } = req.body ?? {};

    if (!centre_name || !address || !city || !state || !pin_code || !contact_person || !contact_phone) {
      res.status(400).json({ error: 'All core donation centre fields are required.' });
      return;
    }

    const centreId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO donation_centres (
           centre_name, address, city, state, pin_code, contact_person,
           contact_phone, contact_email, operating_hours, cold_storage_available,
           capacity_kg, is_active, managed_by_admin_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          String(centre_name).trim(),
          String(address).trim(),
          String(city).trim(),
          String(state).trim(),
          String(pin_code).trim(),
          String(contact_person).trim(),
          String(contact_phone).trim(),
          contact_email ? String(contact_email).trim() : null,
          operating_hours ? String(operating_hours).trim() : '08:00 AM - 08:00 PM',
          cold_storage_available ? 1 : 0,
          Math.max(1, Number(capacity_kg || 500)),
          admin.id,
        ]
      );

      await conn.execute(
        `INSERT INTO admin_activity_logs (admin_user_id, action_type, target_table, target_record_id, action_summary)
         VALUES (?, 'CREATE_CENTRE', 'donation_centres', ?, ?)`,
        [admin.id, result.insertId, `Registered donation centre "${String(centre_name).trim()}" in ${city} (${pin_code})`]
      );

      return result.insertId;
    });

    res.status(201).json({ id: centreId, message: 'Donation centre registered in MySQL.' });
  } catch (err) {
    next(err);
  }
});

router.put('/centres/:id', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const centreId = Number(req.params.id);
    if (!Number.isInteger(centreId) || centreId <= 0) {
      res.status(400).json({ error: 'Invalid donation centre ID.' });
      return;
    }
    const body = req.body ?? {};

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM donation_centres WHERE id = ? FOR UPDATE`,
        [centreId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('Donation centre not found.'), { statusCode: 404 });
      }
      const existing = rows[0];

      await conn.execute(
        `UPDATE donation_centres
         SET centre_name = ?, address = ?, city = ?, state = ?, pin_code = ?,
             contact_person = ?, contact_phone = ?, contact_email = ?,
             operating_hours = ?, cold_storage_available = ?, capacity_kg = ?, is_active = ?
         WHERE id = ?`,
        [
          String(body.centre_name ?? existing.centre_name).trim(),
          String(body.address ?? existing.address).trim(),
          String(body.city ?? existing.city).trim(),
          String(body.state ?? existing.state).trim(),
          String(body.pin_code ?? existing.pin_code).trim(),
          String(body.contact_person ?? existing.contact_person).trim(),
          String(body.contact_phone ?? existing.contact_phone).trim(),
          body.contact_email !== undefined ? (body.contact_email ? String(body.contact_email).trim() : null) : existing.contact_email,
          String(body.operating_hours ?? existing.operating_hours).trim(),
          body.cold_storage_available !== undefined ? (body.cold_storage_available ? 1 : 0) : existing.cold_storage_available,
          Math.max(1, Number(body.capacity_kg ?? existing.capacity_kg)),
          body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
          centreId,
        ]
      );

      await conn.execute(
        `INSERT INTO admin_activity_logs (admin_user_id, action_type, target_table, target_record_id, action_summary)
         VALUES (?, 'UPDATE_CENTRE', 'donation_centres', ?, ?)`,
        [admin.id, centreId, `Updated donation centre #${centreId}`]
      );
    });

    res.json({ message: 'Donation centre updated.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/centres/:id', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const centreId = Number(req.params.id);
    if (!Number.isInteger(centreId) || centreId <= 0) {
      res.status(400).json({ error: 'Invalid donation centre ID.' });
      return;
    }

    await withTransaction(async (conn) => {
      const [existingRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM donation_centres WHERE id = ? FOR UPDATE`,
        [centreId]
      );
      if (existingRows.length === 0) {
        throw Object.assign(new Error('Donation centre not found.'), { statusCode: 404 });
      }

      const [refs] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM redistribution_records WHERE donation_centre_id = ? LIMIT 1`,
        [centreId]
      );

      if (refs.length > 0) {
        await conn.execute(`UPDATE donation_centres SET is_active = 0 WHERE id = ?`, [centreId]);
      } else {
        await conn.execute(`DELETE FROM donation_centres WHERE id = ?`, [centreId]);
      }

      await conn.execute(
        `INSERT INTO admin_activity_logs (admin_user_id, action_type, target_table, target_record_id, action_summary)
         VALUES (?, 'DEACTIVATE_CENTRE', 'donation_centres', ?, ?)`,
        [admin.id, centreId, `Removed/deactivated donation centre #${centreId}`]
      );
    });

    res.json({ message: 'Donation centre updated.' });
  } catch (err) {
    next(err);
  }
});

export default router;
