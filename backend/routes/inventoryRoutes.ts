import { Router, Response, NextFunction } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { query, execute, withTransaction } from '../config/db.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const VALID_UNITS = new Set(['kg', 'g', 'liters', 'packs', 'boxes', 'plates', 'loaves']);
const VALID_STORAGE = new Set(['AMBIENT', 'REFRIGERATED', 'FROZEN']);

function toYyyyMmDd(val: unknown): string {
  if (val instanceof Date) {
    const year = val.getFullYear();
    const month = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  const str = String(val || '').trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return '';
}

function computeExpiryStatus(expiryDateStr: string, reminderDays: number): {
  status: 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED';
  daysRemaining: number;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDateStr.slice(0, 10)}T00:00:00`);
  const diffMs = exp.getTime() - today.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    return { status: 'EXPIRED', daysRemaining };
  }
  if (daysRemaining <= reminderDays) {
    return { status: 'EXPIRING_SOON', daysRemaining };
  }
  return { status: 'SAFE', daysRemaining };
}

router.get('/products', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { q, category_id, expiry_status } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user.role === 'DONOR') {
      conditions.push('fp.donor_user_id = ?');
      params.push(user.id);
    }
    if (q && String(q).trim()) {
      conditions.push('(fp.product_name LIKE ? OR fp.batch_code LIKE ? OR fc.name LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term, term);
    }
    if (category_id && Number(category_id) > 0) {
      conditions.push('fp.category_id = ?');
      params.push(Number(category_id));
    }
    if (expiry_status && ['SAFE', 'EXPIRING_SOON', 'EXPIRED'].includes(String(expiry_status))) {
      conditions.push('fp.expiry_status = ?');
      params.push(String(expiry_status));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query<RowDataPacket[]>(
      `SELECT
         fp.*,
         DATEDIFF(fp.expiry_date, CURDATE()) AS days_remaining,
         fc.name AS category_name,
         u.full_name AS donor_name,
         dp.organization_name AS donor_organization
       FROM food_products fp
       INNER JOIN food_categories fc ON fp.category_id = fc.id
       INNER JOIN users u ON fp.donor_user_id = u.id
       LEFT JOIN donor_profiles dp ON u.id = dp.user_id
       ${whereClause}
       ORDER BY fp.expiry_date ASC, fp.id DESC`,
      params
    );

    res.json({ products: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/products', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const {
      category_id,
      product_name,
      quantity,
      unit,
      expiry_date,
      storage_condition,
      allergen_info,
      handling_instructions,
      batch_code,
      donor_user_id,
    } = req.body ?? {};

    const targetDonorId =
      user.role === 'ADMIN' && Number(donor_user_id) > 0 ? Number(donor_user_id) : user.id;

    if (!product_name || String(product_name).trim().length < 2) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: 'Quantity must be greater than 0.' });
      return;
    }
    if (!VALID_UNITS.has(String(unit))) {
      res.status(400).json({ error: 'Invalid measurement unit.' });
      return;
    }
    if (!expiry_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(expiry_date))) {
      res.status(400).json({ error: 'Valid expiry date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!VALID_STORAGE.has(String(storage_condition || 'AMBIENT'))) {
      res.status(400).json({ error: 'Invalid storage condition.' });
      return;
    }

    const catRows = await query<RowDataPacket[]>(
      `SELECT id FROM food_categories WHERE id = ? LIMIT 1`,
      [Number(category_id)]
    );
    if (catRows.length === 0) {
      res.status(400).json({ error: 'Selected food category does not exist.' });
      return;
    }

    const { status, daysRemaining } = computeExpiryStatus(
      String(expiry_date),
      user.reminder_interval_days
    );

    const createdId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO food_products (
           donor_user_id, category_id, product_name, quantity, unit, expiry_date,
           storage_condition, allergen_info, handling_instructions, batch_code, expiry_status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          targetDonorId,
          Number(category_id),
          String(product_name).trim(),
          qty,
          String(unit),
          String(expiry_date),
          String(storage_condition || 'AMBIENT'),
          allergen_info ? String(allergen_info).trim() : null,
          handling_instructions ? String(handling_instructions).trim() : null,
          batch_code ? String(batch_code).trim() : null,
          status,
        ]
      );

      const productId = result.insertId;

      if (status === 'EXPIRING_SOON' || status === 'EXPIRED') {
        const alertLevel =
          status === 'EXPIRED' ? 'EXPIRED' : daysRemaining <= 1 ? 'CRITICAL_24H' : 'EXPIRING_SOON';

        await conn.execute(
          `INSERT INTO expiry_alerts (product_id, donor_user_id, alert_level, days_remaining)
           VALUES (?, ?, ?, ?)`,
          [productId, targetDonorId, alertLevel, daysRemaining]
        );

        await conn.execute(
          `INSERT INTO notifications (
             user_id, notification_type, title, message, related_entity_type, related_entity_id
           ) VALUES (?, 'EXPIRY_ALERT', ?, ?, 'food_products', ?)`,
          [
            targetDonorId,
            `${alertLevel === 'EXPIRED' ? 'Expired Item Logged' : 'Expiring Soon Alert'}: ${String(product_name).trim()}`,
            daysRemaining < 0
              ? `${String(product_name).trim()} (${qty} ${unit}) is already expired and blocked from surplus donation.`
              : `${String(product_name).trim()} (${qty} ${unit}) expires in ${daysRemaining} day(s) on ${expiry_date}.`,
            productId,
          ]
        );
      }

      return productId;
    });

    res.status(201).json({
      id: createdId,
      expiry_status: status,
      message: 'Food product saved to MySQL inventory.',
    });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT * FROM food_products WHERE id = ? LIMIT 1`,
      [productId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Food product not found.' });
      return;
    }
    const existing = rows[0];
    if (user.role !== 'ADMIN' && Number(existing.donor_user_id) !== user.id) {
      res.status(403).json({ error: 'You are not authorized to edit this product.' });
      return;
    }

    const body = req.body ?? {};
    const productName = String(body.product_name ?? existing.product_name).trim();
    if (productName.length < 2) {
      res.status(400).json({ error: 'Product name must be at least 2 characters.' });
      return;
    }

    const qty = Number(body.quantity ?? existing.quantity);
    if (!Number.isFinite(qty) || qty < 0) {
      res.status(400).json({ error: 'Quantity cannot be negative.' });
      return;
    }

    const nextUnit = String(body.unit ?? existing.unit);
    if (!VALID_UNITS.has(nextUnit)) {
      res.status(400).json({ error: 'Invalid measurement unit.' });
      return;
    }

    const nextStorage = String(body.storage_condition ?? existing.storage_condition);
    if (!VALID_STORAGE.has(nextStorage)) {
      res.status(400).json({ error: 'Invalid storage condition.' });
      return;
    }

    const nextCategoryId = Number(body.category_id ?? existing.category_id);
    if (!Number.isInteger(nextCategoryId) || nextCategoryId <= 0) {
      res.status(400).json({ error: 'Invalid food category ID.' });
      return;
    }

    const expiryDate = body.expiry_date
      ? toYyyyMmDd(body.expiry_date)
      : toYyyyMmDd(existing.expiry_date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      res.status(400).json({ error: 'Valid expiry date (YYYY-MM-DD) is required.' });
      return;
    }

    const { status } = computeExpiryStatus(expiryDate, user.reminder_interval_days);

    await withTransaction(async (conn) => {
      const [lockedRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, donor_user_id, unit FROM food_products WHERE id = ? FOR UPDATE`,
        [productId]
      );
      if (lockedRows.length === 0) throw Object.assign(new Error('Food product not found.'), { statusCode: 404 });
      if (user.role !== 'ADMIN' && Number(lockedRows[0].donor_user_id) !== user.id) {
        throw Object.assign(new Error('You are not authorized to edit this product.'), { statusCode: 403 });
      }
      const [listedRows] = await conn.execute<RowDataPacket[]>(
        `SELECT COALESCE(SUM(available_quantity), 0) AS listed_quantity
         FROM surplus_listings
         WHERE product_id = ? AND listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')`,
        [productId]
      );
      const listedQuantity = Number(listedRows[0]?.listed_quantity || 0);
      if (qty < listedQuantity) {
        throw Object.assign(
          new Error(`Food inventory cannot be reduced below the ${listedQuantity} ${lockedRows[0].unit} already listed for donation.`),
          { statusCode: 409 }
        );
      }

      await conn.execute(
        `UPDATE food_products
         SET category_id = ?, product_name = ?, quantity = ?, unit = ?, expiry_date = ?,
             storage_condition = ?, allergen_info = ?, handling_instructions = ?,
             batch_code = ?, expiry_status = ?, is_wasted = ?
         WHERE id = ?`,
        [
          nextCategoryId,
          productName,
          qty,
          nextUnit,
          expiryDate,
          nextStorage,
          body.allergen_info !== undefined ? (body.allergen_info ? String(body.allergen_info).trim() : null) : existing.allergen_info,
          body.handling_instructions !== undefined ? (body.handling_instructions ? String(body.handling_instructions).trim() : null) : existing.handling_instructions,
          body.batch_code !== undefined ? (body.batch_code ? String(body.batch_code).trim() : null) : existing.batch_code,
          status,
          body.is_wasted !== undefined ? (body.is_wasted ? 1 : 0) : existing.is_wasted,
          productId,
        ]
      );

      if (status === 'EXPIRED') {
        await conn.execute(
          `UPDATE surplus_listings
           SET listing_status = 'EXPIRED'
           WHERE product_id = ? AND listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')`,
          [productId]
        );
      }
    });

    res.json({ message: 'Food product updated successfully.', expiry_status: status });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const rows = await query<RowDataPacket[]>(
      `SELECT id, donor_user_id FROM food_products WHERE id = ? LIMIT 1`,
      [productId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Food product not found.' });
      return;
    }
    if (user.role !== 'ADMIN' && Number(rows[0].donor_user_id) !== user.id) {
      res.status(403).json({ error: 'You are not authorized to delete this product.' });
      return;
    }

    const linkedListings = await query<RowDataPacket[]>(
      `SELECT id FROM surplus_listings WHERE product_id = ? LIMIT 1`,
      [productId]
    );
    if (linkedListings.length > 0) {
      res.status(409).json({
        error: 'Cannot delete a product that is linked to surplus donation listings. Cancel or retain historical records instead.',
      });
      return;
    }

    await execute(`DELETE FROM food_products WHERE id = ?`, [productId]);
    res.json({ message: 'Food product deleted.' });
  } catch (err) {
    next(err);
  }
});

router.get('/expiry-alerts', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { level, acknowledged } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user.role === 'DONOR') {
      conditions.push('ea.donor_user_id = ?');
      params.push(user.id);
    }
    if (level && ['EXPIRING_SOON', 'CRITICAL_24H', 'EXPIRED'].includes(String(level))) {
      conditions.push('ea.alert_level = ?');
      params.push(String(level));
    }
    if (acknowledged === '0' || acknowledged === '1') {
      conditions.push('ea.is_acknowledged = ?');
      params.push(Number(acknowledged));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const alerts = await query<RowDataPacket[]>(
      `SELECT
         ea.*,
         fp.product_name,
         fp.quantity,
         fp.unit,
         fp.expiry_date,
         fp.storage_condition,
         fp.expiry_status,
         fc.name AS category_name,
         u.full_name AS donor_name,
         dp.organization_name AS donor_organization
       FROM expiry_alerts ea
       INNER JOIN food_products fp ON ea.product_id = fp.id
       INNER JOIN food_categories fc ON fp.category_id = fc.id
       INNER JOIN users u ON ea.donor_user_id = u.id
       LEFT JOIN donor_profiles dp ON u.id = dp.user_id
       ${whereClause}
       ORDER BY ea.is_acknowledged ASC, ea.days_remaining ASC, ea.generated_at DESC`,
      params
    );

    res.json({ alerts });
  } catch (err) {
    next(err);
  }
});

router.post('/expiry-alerts/scan', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const thresholdOverride = req.body?.threshold_days ? Number(req.body.threshold_days) : null;

    const result = await withTransaction(async (conn) => {
      const donorFilter = user.role === 'DONOR' ? 'WHERE fp.donor_user_id = ?' : '';
      const donorParams = user.role === 'DONOR' ? [user.id] : [];

      const [products] = await conn.execute<RowDataPacket[]>(
        `SELECT fp.id, fp.donor_user_id, fp.product_name, fp.quantity, fp.unit, fp.expiry_date,
                fp.is_wasted, u.reminder_interval_days
         FROM food_products fp
         INNER JOIN users u ON fp.donor_user_id = u.id
         ${donorFilter}`,
        donorParams
      );

      let updatedCount = 0;
      let newAlertsCount = 0;

      for (const p of products) {
        const daysWindow = thresholdOverride || Number(p.reminder_interval_days || 3);
        const expDateStr = toYyyyMmDd(p.expiry_date);
        const { status, daysRemaining } = computeExpiryStatus(expDateStr, daysWindow);

        await conn.execute(`UPDATE food_products SET expiry_status = ? WHERE id = ?`, [status, p.id]);
        updatedCount++;

        if (status === 'EXPIRED') {
          await conn.execute(
            `UPDATE surplus_listings
             SET listing_status = 'EXPIRED'
             WHERE product_id = ? AND listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')`,
            [p.id]
          );
        }

        if ((status === 'EXPIRING_SOON' || status === 'EXPIRED') && Number(p.quantity) > 0 && !p.is_wasted) {
          const [existingAlert] = await conn.execute<RowDataPacket[]>(
            `SELECT id FROM expiry_alerts WHERE product_id = ? AND DATE(generated_at) = CURDATE() LIMIT 1`,
            [p.id]
          );

          if (existingAlert.length === 0) {
            const alertLevel =
              status === 'EXPIRED' ? 'EXPIRED' : daysRemaining <= 1 ? 'CRITICAL_24H' : 'EXPIRING_SOON';

            await conn.execute(
              `INSERT INTO expiry_alerts (product_id, donor_user_id, alert_level, days_remaining)
               VALUES (?, ?, ?, ?)`,
              [p.id, p.donor_user_id, alertLevel, daysRemaining]
            );

            await conn.execute(
              `INSERT INTO notifications (
                 user_id, notification_type, title, message, related_entity_type, related_entity_id
               ) VALUES (?, 'EXPIRY_ALERT', ?, ?, 'food_products', ?)`,
              [
                p.donor_user_id,
                `${alertLevel === 'EXPIRED' ? 'Expired Item Alert' : 'Expiry Reminder'}: ${p.product_name}`,
                daysRemaining < 0
                  ? `${p.product_name} expired ${Math.abs(daysRemaining)} day(s) ago.`
                  : `${p.product_name} (${p.quantity} ${p.unit}) expires in ${daysRemaining} day(s).`,
                p.id,
              ]
            );
            newAlertsCount++;
          }
        }
      }

      return { updatedCount, newAlertsCount };
    });

    res.json({
      message: `Expiry scan completed. Checked ${result.updatedCount} products and created ${result.newAlertsCount} new alerts.`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/expiry-alerts/:id/acknowledge', requireAuth, requireRole('ADMIN', 'DONOR'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const alertId = Number(req.params.id);
    if (!Number.isInteger(alertId) || alertId <= 0) {
      res.status(400).json({ error: 'Invalid expiry alert ID.' });
      return;
    }
    const rows = await query<RowDataPacket[]>(
      `SELECT id, donor_user_id FROM expiry_alerts WHERE id = ? LIMIT 1`,
      [alertId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Expiry alert not found.' });
      return;
    }
    if (user.role !== 'ADMIN' && Number(rows[0].donor_user_id) !== user.id) {
      res.status(403).json({ error: 'Not authorized to acknowledge this alert.' });
      return;
    }

    await execute(`UPDATE expiry_alerts SET is_acknowledged = 1 WHERE id = ?`, [alertId]);
    res.json({ message: 'Expiry alert acknowledged.' });
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const onlyUnread = req.query.unread === '1';
    const notifications = await query<RowDataPacket[]>(
      `SELECT *
       FROM notifications
       WHERE user_id = ? ${onlyUnread ? 'AND is_read = 0' : ''}
       ORDER BY is_read ASC, created_at DESC
       LIMIT 100`,
      [user.id]
    );
    const unreadRows = await query<RowDataPacket[]>(
      `SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = ? AND is_read = 0`,
      [user.id]
    );
    res.json({
      notifications,
      unreadCount: Number(unreadRows[0]?.unread_count || 0),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    await execute(
      `UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0`,
      [user.id]
    );
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const notifId = Number(req.params.id);
    if (!Number.isInteger(notifId) || notifId <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    const result = await execute(
      `UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?`,
      [notifId, user.id]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

export default router;
