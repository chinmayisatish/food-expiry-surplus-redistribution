import { Router, Response, NextFunction } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { query, execute, withTransaction } from '../config/db.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/surplus', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { q, category_id, city, pin_code, status, mine } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (mine === '1' && user.role === 'DONOR') {
      conditions.push('sl.donor_user_id = ?');
      params.push(user.id);
    } else if (user.role === 'NGO') {
      conditions.push("sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')");
      conditions.push('sl.available_quantity > 0');
      conditions.push("fp.expiry_status <> 'EXPIRED'");
      conditions.push('fp.expiry_date >= CURDATE()');
    }

    if (q && String(q).trim()) {
      conditions.push('(sl.title LIKE ? OR fp.product_name LIKE ? OR dp.organization_name LIKE ?)');
      const term = `%${String(q).trim()}%`;
      params.push(term, term, term);
    }
    if (category_id && Number(category_id) > 0) {
      conditions.push('sl.category_id = ?');
      params.push(Number(category_id));
    }
    if (city && String(city).trim()) {
      conditions.push('LOWER(sl.pickup_city) LIKE ?');
      params.push(`%${String(city).trim().toLowerCase()}%`);
    }
    if (pin_code && String(pin_code).trim()) {
      conditions.push('sl.pickup_pin_code LIKE ?');
      params.push(`%${String(pin_code).trim()}%`);
    }
    if (status && String(status).trim() && user.role !== 'NGO') {
      conditions.push('sl.listing_status = ?');
      params.push(String(status).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const listings = await query<RowDataPacket[]>(
      `SELECT
         sl.*,
         fp.product_name,
         fp.expiry_date,
         fp.expiry_status,
         DATEDIFF(fp.expiry_date, CURDATE()) AS days_until_expiry,
         fp.storage_condition,
         fp.allergen_info,
         fp.handling_instructions,
         fc.name AS category_name,
         u.full_name AS donor_name,
         dp.organization_name AS donor_organization,
         dp.donor_type
       FROM surplus_listings sl
       INNER JOIN food_products fp ON sl.product_id = fp.id
       INNER JOIN food_categories fc ON sl.category_id = fc.id
       INNER JOIN users u ON sl.donor_user_id = u.id
       LEFT JOIN donor_profiles dp ON u.id = dp.user_id
       ${whereClause}
       ORDER BY fp.expiry_date ASC, sl.created_at DESC`,
      params
    );

    res.json({ listings });
  } catch (err) {
    next(err);
  }
});

router.get('/surplus/smart-match', requireAuth, requireRole('NGO', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const targetNgoId =
      user.role === 'ADMIN' && Number(req.query.ngo_user_id) > 0
        ? Number(req.query.ngo_user_id)
        : user.id;

    const ngoRows = await query<RowDataPacket[]>(
      `SELECT * FROM ngo_profiles WHERE user_id = ? LIMIT 1`,
      [targetNgoId]
    );
    if (ngoRows.length === 0) {
      res.status(404).json({ error: 'NGO profile not found for smart rule-based matching.' });
      return;
    }

    const matches = await query<RowDataPacket[]>(
      `SELECT
         sl.id AS listing_id,
         sl.title,
         sl.available_quantity,
         sl.total_quantity,
         sl.unit,
         sl.pickup_address,
         sl.pickup_city,
         sl.pickup_pin_code,
         sl.collection_deadline,
         sl.listing_status,
         fp.product_name,
         fp.expiry_date,
         fp.expiry_status,
         DATEDIFF(fp.expiry_date, CURDATE()) AS days_until_expiry,
         fp.storage_condition,
         fp.allergen_info,
         fc.name AS category_name,
         dp.organization_name AS donor_organization,
         CASE
           WHEN DATEDIFF(fp.expiry_date, CURDATE()) <= 1 THEN 40
           WHEN DATEDIFF(fp.expiry_date, CURDATE()) <= 3 THEN 30
           WHEN DATEDIFF(fp.expiry_date, CURDATE()) <= 7 THEN 18
           ELSE 8
         END AS urgency_score,
         CASE
           WHEN sl.pickup_pin_code = np.pin_code THEN 30
           WHEN LOWER(sl.pickup_city) = LOWER(np.city) THEN 20
           ELSE 5
         END AS location_score,
         (
           CASE
             WHEN np.preferred_categories IS NOT NULL AND LOCATE(LOWER(fc.name), LOWER(np.preferred_categories)) > 0 THEN 12
             ELSE 4
           END
           +
           CASE
             WHEN np.storage_capability = 'ALL' OR np.storage_capability = fp.storage_condition THEN 8
             ELSE 0
           END
         ) AS category_storage_score,
         CASE
           WHEN sl.available_quantity <= np.service_capacity_kg THEN 10
           ELSE 4
         END AS capacity_score
       FROM surplus_listings sl
       INNER JOIN food_products fp ON sl.product_id = fp.id
       INNER JOIN food_categories fc ON sl.category_id = fc.id
       LEFT JOIN donor_profiles dp ON sl.donor_user_id = dp.user_id
       INNER JOIN ngo_profiles np ON np.user_id = ?
       WHERE sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
         AND sl.available_quantity > 0
         AND fp.expiry_status <> 'EXPIRED'
         AND fp.expiry_date >= CURDATE()
       ORDER BY (urgency_score + location_score + category_storage_score + capacity_score) DESC, days_until_expiry ASC`,
      [targetNgoId]
    );

    const enriched = matches.map((row) => ({
      ...row,
      total_match_score:
        Number(row.urgency_score) +
        Number(row.location_score) +
        Number(row.category_storage_score) +
        Number(row.capacity_score),
    }));

    res.json({
      ngoProfile: ngoRows[0],
      matchingMethodology: 'Rule-based SQL scoring: Expiry Urgency (40) + Location PIN/City (30) + Category & Storage Fit (20) + Capacity Fit (10)',
      matches: enriched,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/surplus', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const {
      product_id,
      title,
      total_quantity,
      pickup_address,
      pickup_city,
      pickup_pin_code,
      available_from,
      collection_deadline,
      handling_notes,
    } = req.body ?? {};

    const prodId = Number(product_id);
    const qty = Number(total_quantity);
    if (!Number.isInteger(prodId) || prodId <= 0) {
      res.status(400).json({ error: 'Select a valid food product from inventory.' });
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: 'Surplus quantity must be greater than 0.' });
      return;
    }
    if (!pickup_address || !pickup_city || !pickup_pin_code) {
      res.status(400).json({ error: 'Pickup address, city, and PIN code are required.' });
      return;
    }
    if (!available_from || !collection_deadline) {
      res.status(400).json({ error: 'Availability start time and collection deadline are required.' });
      return;
    }

    const fromDate = new Date(available_from);
    const deadlineDate = new Date(collection_deadline);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(deadlineDate.getTime()) || deadlineDate <= fromDate) {
      res.status(400).json({ error: 'Collection deadline must be later than available-from timestamp.' });
      return;
    }

    const createdId = await withTransaction(async (conn) => {
      const [products] = await conn.execute<RowDataPacket[]>(
        `SELECT id, donor_user_id, category_id, product_name, quantity, unit, expiry_date, expiry_status, is_wasted
         FROM food_products
         WHERE id = ?
         FOR UPDATE`,
        [prodId]
      );

      if (products.length === 0) {
        throw Object.assign(new Error('Referenced food product not found.'), { statusCode: 404 });
      }
      const product = products[0];

      if (user.role !== 'ADMIN' && Number(product.donor_user_id) !== user.id) {
        throw Object.assign(new Error('You can only create surplus listings from your own food inventory.'), {
          statusCode: 403,
        });
      }

      const rawExp =
        product.expiry_date instanceof Date
          ? `${product.expiry_date.getFullYear()}-${String(product.expiry_date.getMonth() + 1).padStart(2, '0')}-${String(product.expiry_date.getDate()).padStart(2, '0')}`
          : String(product.expiry_date).slice(0, 10);
      const expDate = new Date(`${rawExp}T23:59:59`);
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (product.expiry_status === 'EXPIRED' || expDate < startOfToday || product.is_wasted) {
        throw Object.assign(
          new Error('Business Rule Violation: Expired or wasted food products cannot be listed for donation.'),
          { statusCode: 400 }
        );
      }

      const [listedRows] = await conn.execute<RowDataPacket[]>(
        `SELECT COALESCE(SUM(available_quantity), 0) AS listed_quantity
         FROM surplus_listings
         WHERE product_id = ? AND listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')`,
        [prodId]
      );
      const alreadyListed = Number(listedRows[0]?.listed_quantity || 0);
      if (alreadyListed + qty > Number(product.quantity)) {
        throw Object.assign(
          new Error(`This product already has ${alreadyListed} ${product.unit} listed. New listings cannot exceed remaining food inventory.`),
          { statusCode: 409 }
        );
      }

      if (qty > Number(product.quantity)) {
        throw Object.assign(
          new Error(`Surplus quantity (${qty}) cannot exceed available product inventory (${product.quantity} ${product.unit}).`),
          { statusCode: 400 }
        );
      }

      const listingTitle = title && String(title).trim() ? String(title).trim() : `${product.product_name} (${qty} ${product.unit})`;

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO surplus_listings (
           product_id, donor_user_id, category_id, title, total_quantity, available_quantity,
           unit, pickup_address, pickup_city, pickup_pin_code, available_from,
           collection_deadline, handling_notes, listing_status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE')`,
        [
          prodId,
          Number(product.donor_user_id),
          Number(product.category_id),
          listingTitle,
          qty,
          qty,
          product.unit,
          String(pickup_address).trim(),
          String(pickup_city).trim(),
          String(pickup_pin_code).trim(),
          fromDate,
          deadlineDate,
          handling_notes ? String(handling_notes).trim() : null,
        ]
      );

      return result.insertId;
    });

    res.status(201).json({
      id: createdId,
      message: 'Surplus food listing published to MySQL.',
    });
  } catch (err) {
    next(err);
  }
});

router.put('/surplus/:id', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const listingId = Number(req.params.id);
    if (!Number.isInteger(listingId) || listingId <= 0) {
      res.status(400).json({ error: 'Invalid surplus listing ID.' });
      return;
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT sl.*, fp.expiry_date, fp.expiry_status, fp.quantity AS product_quantity
       FROM surplus_listings sl
       INNER JOIN food_products fp ON sl.product_id = fp.id
       WHERE sl.id = ? LIMIT 1`,
      [listingId]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: 'Surplus listing not found.' });
      return;
    }
    const existing = rows[0];
    if (user.role !== 'ADMIN' && Number(existing.donor_user_id) !== user.id) {
      res.status(403).json({ error: 'Not authorized to edit this surplus listing.' });
      return;
    }

    const body = req.body ?? {};
    const totalQty = Number(body.total_quantity ?? existing.total_quantity);
    if (!Number.isFinite(totalQty) || totalQty <= 0) {
      res.status(400).json({ error: 'Total quantity must be greater than 0.' });
      return;
    }
    const allocatedSoFar = Number(existing.total_quantity) - Number(existing.available_quantity);
    if (totalQty < allocatedSoFar) {
      res.status(400).json({
        error: `Total quantity cannot be reduced below already allocated quantity (${allocatedSoFar} ${existing.unit}).`,
      });
      return;
    }

    const nextDeadline = body.collection_deadline
      ? new Date(body.collection_deadline)
      : new Date(existing.collection_deadline);
    if (Number.isNaN(nextDeadline.getTime()) || nextDeadline <= new Date(existing.available_from)) {
      res.status(400).json({ error: 'Collection deadline must be a valid timestamp later than available-from.' });
      return;
    }

    const newAvail = totalQty - allocatedSoFar;
    const newStatus =
      existing.listing_status === 'EXPIRED'
        ? 'EXPIRED'
        : body.listing_status === 'CANCELLED'
        ? 'CANCELLED'
        : newAvail === 0
        ? 'ALLOCATED'
        : allocatedSoFar > 0
        ? 'PARTIALLY_ALLOCATED'
        : 'AVAILABLE';

    if (newStatus === 'AVAILABLE' || newStatus === 'PARTIALLY_ALLOCATED') {
      const [otherRows] = await query<RowDataPacket[]>(
        `SELECT COALESCE(SUM(available_quantity), 0) AS listed_quantity
         FROM surplus_listings
         WHERE product_id = ? AND id <> ?
           AND listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')`,
        [existing.product_id, listingId]
      );
      const otherListed = Number(otherRows[0]?.listed_quantity || 0);
      if (otherListed + newAvail > Number(existing.product_quantity)) {
        res.status(409).json({ error: 'The updated listing would exceed the remaining food inventory.' });
        return;
      }
    }

    await execute(
      `UPDATE surplus_listings
       SET title = ?, total_quantity = ?, available_quantity = ?, pickup_address = ?,
           pickup_city = ?, pickup_pin_code = ?, collection_deadline = ?,
           handling_notes = ?, listing_status = ?
       WHERE id = ?`,
      [
        String(body.title ?? existing.title).trim(),
        totalQty,
        newAvail,
        String(body.pickup_address ?? existing.pickup_address).trim(),
        String(body.pickup_city ?? existing.pickup_city).trim(),
        String(body.pickup_pin_code ?? existing.pickup_pin_code).trim(),
        nextDeadline,
        body.handling_notes !== undefined ? (body.handling_notes ? String(body.handling_notes).trim() : null) : existing.handling_notes,
        newStatus,
        listingId,
      ]
    );

    res.json({ message: 'Surplus listing updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/surplus/:id', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const listingId = Number(req.params.id);
    if (!Number.isInteger(listingId) || listingId <= 0) {
      res.status(400).json({ error: 'Invalid surplus listing ID.' });
      return;
    }
    const rows = await query<RowDataPacket[]>(
      `SELECT id, donor_user_id FROM surplus_listings WHERE id = ? LIMIT 1`,
      [listingId]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Surplus listing not found.' });
      return;
    }
    if (user.role !== 'ADMIN' && Number(rows[0].donor_user_id) !== user.id) {
      res.status(403).json({ error: 'Not authorized to remove this listing.' });
      return;
    }

    const refs = await query<RowDataPacket[]>(
      `SELECT id FROM donation_requests WHERE listing_id = ? LIMIT 1`,
      [listingId]
    );
    if (refs.length > 0) {
      await execute(
        `UPDATE surplus_listings SET listing_status = 'CANCELLED' WHERE id = ?`,
        [listingId]
      );
      res.json({
        message: 'Listing marked as CANCELLED to preserve donation request history.',
      });
      return;
    }

    await execute(`DELETE FROM surplus_listings WHERE id = ?`, [listingId]);
    res.json({ message: 'Surplus listing removed.' });
  } catch (err) {
    next(err);
  }
});

export default router;
