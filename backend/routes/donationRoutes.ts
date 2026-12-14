import { Router, Response, NextFunction } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { query, withTransaction } from '../config/db.js';
import {
  AuthenticatedRequest,
  requireApprovedNgo,
  requireAuth,
  requireRole,
} from '../middleware/auth.js';

const router = Router();

const VALID_STAGE_TRANSITIONS: Record<string, string[]> = {
  ACCEPTED: ['SCHEDULED', 'COLLECTED'],
  SCHEDULED: ['COLLECTED'],
  COLLECTED: ['IN_TRANSIT', 'DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
};

router.get('/requests', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { status } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user.role === 'DONOR') {
      conditions.push('dr.donor_user_id = ?');
      params.push(user.id);
    } else if (user.role === 'NGO') {
      conditions.push('dr.ngo_user_id = ?');
      params.push(user.id);
    }

    if (status && String(status).trim()) {
      conditions.push('dr.request_status = ?');
      params.push(String(status).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const requests = await query<RowDataPacket[]>(
      `SELECT
         dr.*,
         sl.title AS listing_title,
         sl.available_quantity,
         sl.unit,
         sl.pickup_address,
         sl.pickup_city,
         sl.collection_deadline,
         fp.product_name,
         fp.expiry_date,
         fc.name AS category_name,
         ngo_u.full_name AS ngo_contact_name,
         np.organization_name AS ngo_organization,
         np.city AS ngo_city,
         donor_u.full_name AS donor_contact_name,
         dp.organization_name AS donor_organization,
         dc.centre_name
       FROM donation_requests dr
       INNER JOIN surplus_listings sl ON dr.listing_id = sl.id
       INNER JOIN food_products fp ON sl.product_id = fp.id
       INNER JOIN food_categories fc ON sl.category_id = fc.id
       INNER JOIN users ngo_u ON dr.ngo_user_id = ngo_u.id
       LEFT JOIN ngo_profiles np ON ngo_u.id = np.user_id
       INNER JOIN users donor_u ON dr.donor_user_id = donor_u.id
       LEFT JOIN donor_profiles dp ON donor_u.id = dp.user_id
       LEFT JOIN donation_centres dc ON dr.donation_centre_id = dc.id
       ${whereClause}
       ORDER BY dr.requested_at DESC`,
      params
    );

    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.post('/requests', requireAuth, requireRole('NGO'), requireApprovedNgo, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { listing_id, requested_quantity, donation_centre_id, ngo_notes } = req.body ?? {};
    const listingId = Number(listing_id);
    const reqQty = Number(requested_quantity);

    if (!Number.isInteger(listingId) || listingId <= 0) {
      res.status(400).json({ error: 'Valid surplus listing ID is required.' });
      return;
    }
    if (!Number.isFinite(reqQty) || reqQty <= 0) {
      res.status(400).json({ error: 'Requested quantity must be greater than 0.' });
      return;
    }

    const requestId = await withTransaction(async (conn) => {
      const [listings] = await conn.execute<RowDataPacket[]>(
        `SELECT sl.*, fp.expiry_date, fp.expiry_status
         FROM surplus_listings sl
         INNER JOIN food_products fp ON sl.product_id = fp.id
         WHERE sl.id = ?
         FOR UPDATE`,
        [listingId]
      );

      if (listings.length === 0) {
        throw Object.assign(new Error('Surplus listing not found.'), { statusCode: 404 });
      }
      const listing = listings[0];

      if (!['AVAILABLE', 'PARTIALLY_ALLOCATED'].includes(listing.listing_status)) {
        throw Object.assign(new Error('This surplus listing is no longer open for requests.'), {
          statusCode: 400,
        });
      }
      if (listing.expiry_status === 'EXPIRED') {
        throw Object.assign(new Error('Cannot request expired food.'), { statusCode: 400 });
      }
      if (reqQty > Number(listing.available_quantity)) {
        throw Object.assign(
          new Error(`Requested quantity (${reqQty}) exceeds available surplus quantity (${listing.available_quantity} ${listing.unit}).`),
          { statusCode: 400 }
        );
      }

      const [existingPending] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM donation_requests
         WHERE listing_id = ? AND ngo_user_id = ? AND request_status = 'PENDING'
         LIMIT 1`,
        [listingId, user.id]
      );
      if (existingPending.length > 0) {
        throw Object.assign(
          new Error('You already have a pending request for this surplus listing.'),
          { statusCode: 409 }
        );
      }

      let centreId: number | null = null;
      if (donation_centre_id !== null && donation_centre_id !== undefined && donation_centre_id !== '') {
        const parsedCentreId = Number(donation_centre_id);
        if (!Number.isInteger(parsedCentreId) || parsedCentreId <= 0) {
          throw Object.assign(new Error('Invalid donation centre selected.'), { statusCode: 400 });
        }
        const [centreRows] = await conn.execute<RowDataPacket[]>(
          `SELECT id FROM donation_centres WHERE id = ? AND is_active = 1 LIMIT 1`,
          [parsedCentreId]
        );
        if (centreRows.length === 0) {
          throw Object.assign(new Error('Selected donation centre is unavailable or inactive.'), {
            statusCode: 400,
          });
        }
        centreId = parsedCentreId;
      }

      const [resInsert] = await conn.execute<ResultSetHeader>(
        `INSERT INTO donation_requests (
           listing_id, ngo_user_id, donor_user_id, donation_centre_id,
           requested_quantity, request_status, ngo_notes
         ) VALUES (?, ?, ?, ?, ?, 'PENDING', ?)`,
        [
          listingId,
          user.id,
          Number(listing.donor_user_id),
          centreId,
          reqQty,
          ngo_notes ? String(ngo_notes).trim() : null,
        ]
      );

      await conn.execute(
        `INSERT INTO notifications (
           user_id, notification_type, title, message, related_entity_type, related_entity_id
         ) VALUES (?, 'DONATION_REQUEST', ?, ?, 'donation_requests', ?)`,
        [
          Number(listing.donor_user_id),
          'New NGO Donation Request',
          `${user.full_name} requested ${reqQty} ${listing.unit} from "${listing.title}".`,
          resInsert.insertId,
        ]
      );

      return resInsert.insertId;
    });

    res.status(201).json({
      id: requestId,
      message: 'Donation request submitted successfully.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/requests/:id/accept', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      res.status(400).json({ error: 'Invalid donation request ID.' });
      return;
    }
    const { approved_quantity, donor_response_notes, pickup_scheduled_at } = req.body ?? {};
    const scheduledDate = pickup_scheduled_at ? new Date(pickup_scheduled_at) : null;
    if (scheduledDate && Number.isNaN(scheduledDate.getTime())) {
      res.status(400).json({ error: 'Invalid scheduled pickup timestamp.' });
      return;
    }

    const result = await withTransaction(async (conn) => {
      const [reqRows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM donation_requests WHERE id = ? FOR UPDATE`,
        [requestId]
      );
      if (reqRows.length === 0) {
        throw Object.assign(new Error('Donation request not found.'), { statusCode: 404 });
      }
      const reqRow = reqRows[0];

      if (user.role !== 'ADMIN' && Number(reqRow.donor_user_id) !== user.id) {
        throw Object.assign(new Error('Not authorized to approve this donation request.'), {
          statusCode: 403,
        });
      }
      if (reqRow.request_status !== 'PENDING') {
        throw Object.assign(new Error(`Request is already ${reqRow.request_status}.`), {
          statusCode: 400,
        });
      }

      const [listingRows] = await conn.execute<RowDataPacket[]>(
        `SELECT sl.*, fp.expiry_date, fp.expiry_status
         FROM surplus_listings sl
         INNER JOIN food_products fp ON sl.product_id = fp.id
         WHERE sl.id = ?
         FOR UPDATE`,
        [reqRow.listing_id]
      );
      const listing = listingRows[0];

      if (!listing) {
        throw Object.assign(new Error('Linked surplus listing not found.'), { statusCode: 404 });
      }
      if (listing.expiry_status === 'EXPIRED') {
        throw Object.assign(new Error('Expired food cannot be allocated for redistribution.'), {
          statusCode: 400,
        });
      }

      const finalQty = Number(approved_quantity ?? reqRow.requested_quantity);
      if (!Number.isFinite(finalQty) || finalQty <= 0) {
        throw Object.assign(new Error('Approved quantity must be greater than 0.'), {
          statusCode: 400,
        });
      }
      if (finalQty > Number(listing.available_quantity)) {
        throw Object.assign(
          new Error(`Cannot allocate ${finalQty} ${listing.unit}. Only ${listing.available_quantity} ${listing.unit} remaining.`),
          { statusCode: 409 }
        );
      }

      const [inventoryUpdate] = await conn.execute<ResultSetHeader>(
        `UPDATE food_products SET quantity = quantity - ? WHERE id = ? AND quantity >= ?`,
        [finalQty, listing.product_id, finalQty]
      );
      if (inventoryUpdate.affectedRows !== 1) {
        throw Object.assign(new Error('Food inventory no longer has enough quantity to approve this request.'), { statusCode: 409 });
      }

      const newRemaining = Number((Number(listing.available_quantity) - finalQty).toFixed(2));
      const newListingStatus = newRemaining === 0 ? 'ALLOCATED' : 'PARTIALLY_ALLOCATED';

      await conn.execute(
        `UPDATE surplus_listings
         SET available_quantity = ?, listing_status = ?
         WHERE id = ?`,
        [newRemaining, newListingStatus, listing.id]
      );

      await conn.execute(
        `UPDATE donation_requests
         SET request_status = 'ACCEPTED',
             approved_quantity = ?,
             donor_response_notes = ?,
             responded_at = NOW()
         WHERE id = ?`,
        [
          finalQty,
          donor_response_notes ? String(donor_response_notes).trim() : null,
          requestId,
        ]
      );

      const initialStage = pickup_scheduled_at ? 'SCHEDULED' : 'ACCEPTED';
      const [redistRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO redistribution_records (
           request_id, listing_id, donor_user_id, ngo_user_id, donation_centre_id,
           allocated_quantity, unit, current_stage, pickup_scheduled_at, handover_notes
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          requestId,
          listing.id,
          reqRow.donor_user_id,
          reqRow.ngo_user_id,
          reqRow.donation_centre_id,
          finalQty,
          listing.unit,
          initialStage,
          scheduledDate,
          donor_response_notes ? String(donor_response_notes).trim() : null,
        ]
      );

      await conn.execute(
        `INSERT INTO notifications (
           user_id, notification_type, title, message, related_entity_type, related_entity_id
         ) VALUES (?, 'REQUEST_UPDATE', ?, ?, 'redistribution_records', ?)`,
        [
          reqRow.ngo_user_id,
          'Donation Request Accepted',
          `Your request for "${listing.title}" was approved for ${finalQty} ${listing.unit}.`,
          redistRes.insertId,
        ]
      );

      return { redistributionId: redistRes.insertId, remainingQuantity: newRemaining };
    });

    res.json({
      message: 'Donation request accepted atomically and inventory updated.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/requests/:id/reject', requireAuth, requireRole('DONOR', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      res.status(400).json({ error: 'Invalid donation request ID.' });
      return;
    }
    const { donor_response_notes } = req.body ?? {};

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM donation_requests WHERE id = ? FOR UPDATE`,
        [requestId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('Donation request not found.'), { statusCode: 404 });
      }
      const reqRow = rows[0];
      if (user.role !== 'ADMIN' && Number(reqRow.donor_user_id) !== user.id) {
        throw Object.assign(new Error('Not authorized to reject this request.'), { statusCode: 403 });
      }
      if (reqRow.request_status !== 'PENDING') {
        throw Object.assign(new Error('Only PENDING requests can be rejected.'), { statusCode: 400 });
      }

      await conn.execute(
        `UPDATE donation_requests
         SET request_status = 'REJECTED', donor_response_notes = ?, responded_at = NOW()
         WHERE id = ?`,
        [donor_response_notes ? String(donor_response_notes).trim() : 'Request declined by donor.', requestId]
      );

      await conn.execute(
        `INSERT INTO notifications (
           user_id, notification_type, title, message, related_entity_type, related_entity_id
         ) VALUES (?, 'REQUEST_UPDATE', 'Donation Request Declined', ?, 'donation_requests', ?)`,
        [
          reqRow.ngo_user_id,
          `Request #${requestId} was declined. Inventory quantities remain unchanged.`,
          requestId,
        ]
      );
    });

    res.json({ message: 'Donation request rejected without altering surplus inventory.' });
  } catch (err) {
    next(err);
  }
});

router.post('/requests/:id/cancel', requireAuth, requireRole('NGO', 'ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      res.status(400).json({ error: 'Invalid donation request ID.' });
      return;
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM donation_requests WHERE id = ? FOR UPDATE`,
        [requestId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('Donation request not found.'), { statusCode: 404 });
      }
      const reqRow = rows[0];
      if (user.role !== 'ADMIN' && Number(reqRow.ngo_user_id) !== user.id) {
        throw Object.assign(new Error('Not authorized to cancel this request.'), { statusCode: 403 });
      }
      if (reqRow.request_status !== 'PENDING') {
        throw Object.assign(new Error('Only PENDING requests can be cancelled.'), { statusCode: 400 });
      }

      await conn.execute(
        `UPDATE donation_requests SET request_status = 'CANCELLED', responded_at = NOW() WHERE id = ?`,
        [requestId]
      );
    });

    res.json({ message: 'Donation request cancelled.' });
  } catch (err) {
    next(err);
  }
});

router.get('/redistributions', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { stage } = req.query;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user.role === 'DONOR') {
      conditions.push('rr.donor_user_id = ?');
      params.push(user.id);
    } else if (user.role === 'NGO') {
      conditions.push('rr.ngo_user_id = ?');
      params.push(user.id);
    }

    if (stage && String(stage).trim()) {
      conditions.push('rr.current_stage = ?');
      params.push(String(stage).trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const records = await query<RowDataPacket[]>(
      `SELECT
         rr.*,
         sl.title AS listing_title,
         sl.pickup_address,
         sl.pickup_city,
         fp.product_name,
         fc.name AS category_name,
         dp.organization_name AS donor_organization,
         donor_u.full_name AS donor_name,
         np.organization_name AS ngo_organization,
         ngo_u.full_name AS ngo_name,
         dc.centre_name,
         dc.city AS centre_city
       FROM redistribution_records rr
       INNER JOIN surplus_listings sl ON rr.listing_id = sl.id
       INNER JOIN food_products fp ON sl.product_id = fp.id
       INNER JOIN food_categories fc ON sl.category_id = fc.id
       INNER JOIN users donor_u ON rr.donor_user_id = donor_u.id
       LEFT JOIN donor_profiles dp ON donor_u.id = dp.user_id
       INNER JOIN users ngo_u ON rr.ngo_user_id = ngo_u.id
       LEFT JOIN ngo_profiles np ON ngo_u.id = np.user_id
       LEFT JOIN donation_centres dc ON rr.donation_centre_id = dc.id
       ${whereClause}
       ORDER BY rr.created_at DESC`,
      params
    );

    res.json({ redistributions: records });
  } catch (err) {
    next(err);
  }
});

router.patch('/redistributions/:id/stage', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const recordId = Number(req.params.id);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      res.status(400).json({ error: 'Invalid redistribution record ID.' });
      return;
    }
    const { next_stage, handover_notes, pickup_scheduled_at } = req.body ?? {};
    const scheduledDate = pickup_scheduled_at ? new Date(pickup_scheduled_at) : null;
    if (scheduledDate && Number.isNaN(scheduledDate.getTime())) {
      res.status(400).json({ error: 'Invalid scheduled pickup timestamp.' });
      return;
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM redistribution_records WHERE id = ? FOR UPDATE`,
        [recordId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('Redistribution record not found.'), { statusCode: 404 });
      }
      const record = rows[0];

      const isParticipant =
        user.role === 'ADMIN' ||
        Number(record.donor_user_id) === user.id ||
        Number(record.ngo_user_id) === user.id;

      if (!isParticipant) {
        throw Object.assign(new Error('Not authorized to update this redistribution record.'), {
          statusCode: 403,
        });
      }

      const allowedNext = VALID_STAGE_TRANSITIONS[record.current_stage] || [];
      if (!allowedNext.includes(String(next_stage))) {
        throw Object.assign(
          new Error(`Invalid stage transition from ${record.current_stage} to ${next_stage}.`),
          { statusCode: 400 }
        );
      }

      await conn.execute(
        `UPDATE redistribution_records
         SET current_stage = ?,
             pickup_scheduled_at = COALESCE(?, pickup_scheduled_at),
             collected_at = CASE WHEN ? = 'COLLECTED' AND collected_at IS NULL THEN NOW() ELSE collected_at END,
             delivered_at = CASE WHEN ? = 'DELIVERED' AND delivered_at IS NULL THEN NOW() ELSE delivered_at END,
             handover_notes = COALESCE(?, handover_notes)
         WHERE id = ?`,
        [
          String(next_stage),
          scheduledDate,
          String(next_stage),
          String(next_stage),
          handover_notes ? String(handover_notes).trim() : null,
          recordId,
        ]
      );

      if (next_stage === 'COLLECTED' || next_stage === 'DELIVERED') {
        await conn.execute(
          `UPDATE donation_requests SET request_status = ? WHERE id = ?`,
          [String(next_stage), record.request_id]
        );
      }

      if (next_stage === 'DELIVERED') {
        const [pendingOthers] = await conn.execute<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM redistribution_records
           WHERE listing_id = ? AND current_stage <> 'DELIVERED'`,
          [record.listing_id]
        );
        const [listingRows] = await conn.execute<RowDataPacket[]>(
          `SELECT available_quantity FROM surplus_listings WHERE id = ?`,
          [record.listing_id]
        );
        if (Number(pendingOthers[0]?.cnt || 0) === 0 && Number(listingRows[0]?.available_quantity || 0) === 0) {
          await conn.execute(
            `UPDATE surplus_listings SET listing_status = 'COMPLETED' WHERE id = ?`,
            [record.listing_id]
          );
        }
      }

      const notifyUserId =
        user.id === Number(record.donor_user_id) ? Number(record.ngo_user_id) : Number(record.donor_user_id);

      await conn.execute(
        `INSERT INTO notifications (
           user_id, notification_type, title, message, related_entity_type, related_entity_id
         ) VALUES (?, 'REDISTRIBUTION_UPDATE', ?, ?, 'redistribution_records', ?)`,
        [
          notifyUserId,
          `Redistribution Updated: ${next_stage}`,
          `Allocation #${recordId} (${record.allocated_quantity} ${record.unit}) transitioned to ${next_stage}.`,
          recordId,
        ]
      );
    });

    res.json({ message: `Redistribution status updated to ${next_stage}.` });
  } catch (err) {
    next(err);
  }
});

export default router;
