import { Router, Response, NextFunction } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { query, withTransaction } from '../config/db.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard/summary', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;

    if (user.role === 'ADMIN') {
      const [userStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_users,
           SUM(CASE WHEN role = 'DONOR' THEN 1 ELSE 0 END) AS total_donors,
           SUM(CASE WHEN role = 'NGO' THEN 1 ELSE 0 END) AS total_ngos,
           SUM(CASE WHEN role = 'NGO' AND verification_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_ngos
         FROM users`
      );
      const [productStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_products,
           SUM(CASE WHEN expiry_status = 'SAFE' THEN 1 ELSE 0 END) AS safe_products,
           SUM(CASE WHEN expiry_status = 'EXPIRING_SOON' THEN 1 ELSE 0 END) AS expiring_soon_products,
           SUM(CASE WHEN expiry_status = 'EXPIRED' THEN 1 ELSE 0 END) AS expired_products
         FROM food_products`
      );
      const [alertStats] = await query<RowDataPacket[]>(
        `SELECT COUNT(*) AS active_expiry_alerts FROM expiry_alerts WHERE is_acknowledged = 0`
      );
      const [surplusStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_listings,
           SUM(CASE WHEN listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED') THEN 1 ELSE 0 END) AS active_listings,
           COALESCE(SUM(CASE WHEN listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED') THEN available_quantity ELSE 0 END), 0) AS available_units
         FROM surplus_listings`
      );
      const [requestStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_requests,
           SUM(CASE WHEN request_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_requests
         FROM donation_requests`
      );
      const [redistStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_redistributions,
           SUM(CASE WHEN current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS completed_redistributions,
           COALESCE(SUM(CASE WHEN current_stage = 'DELIVERED' THEN allocated_quantity ELSE 0 END), 0) AS delivered_quantity
         FROM redistribution_records`
      );
      const [centreStats] = await query<RowDataPacket[]>(
        `SELECT COUNT(*) AS active_centres FROM donation_centres WHERE is_active = 1`
      );
      const recentLogs = await query<RowDataPacket[]>(
        `SELECT aal.*, u.full_name AS admin_name
         FROM admin_activity_logs aal
         INNER JOIN users u ON aal.admin_user_id = u.id
         ORDER BY aal.created_at DESC
         LIMIT 12`
      );

      res.json({
        role: 'ADMIN',
        metrics: {
          ...userStats,
          ...productStats,
          ...alertStats,
          ...surplusStats,
          ...requestStats,
          ...redistStats,
          ...centreStats,
        },
        recentLogs,
      });
      return;
    }

    if (user.role === 'DONOR') {
      const [productStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_products,
           SUM(CASE WHEN expiry_status = 'SAFE' THEN 1 ELSE 0 END) AS safe_products,
           SUM(CASE WHEN expiry_status = 'EXPIRING_SOON' THEN 1 ELSE 0 END) AS expiring_soon_products,
           SUM(CASE WHEN expiry_status = 'EXPIRED' THEN 1 ELSE 0 END) AS expired_products
         FROM food_products WHERE donor_user_id = ?`,
        [user.id]
      );
      const [surplusStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_listings,
           SUM(CASE WHEN listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED') THEN 1 ELSE 0 END) AS active_listings,
           COALESCE(SUM(CASE WHEN listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED') THEN available_quantity ELSE 0 END), 0) AS available_units
         FROM surplus_listings WHERE donor_user_id = ?`,
        [user.id]
      );
      const [requestStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_requests,
           SUM(CASE WHEN request_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_requests
         FROM donation_requests WHERE donor_user_id = ?`,
        [user.id]
      );
      const [redistStats] = await query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_redistributions,
           SUM(CASE WHEN current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS completed_redistributions,
           COALESCE(SUM(allocated_quantity), 0) AS total_allocated_units
         FROM redistribution_records WHERE donor_user_id = ?`,
        [user.id]
      );
      const upcomingExpiries = await query<RowDataPacket[]>(
        `SELECT fp.id, fp.product_name, fp.quantity, fp.unit, fp.expiry_date, fp.expiry_status,
                DATEDIFF(fp.expiry_date, CURDATE()) AS days_remaining, fc.name AS category_name
         FROM food_products fp
         INNER JOIN food_categories fc ON fp.category_id = fc.id
         WHERE fp.donor_user_id = ? AND fp.expiry_status IN ('EXPIRING_SOON', 'EXPIRED')
         ORDER BY fp.expiry_date ASC
         LIMIT 8`,
        [user.id]
      );

      res.json({
        role: 'DONOR',
        metrics: {
          ...productStats,
          ...surplusStats,
          ...requestStats,
          ...redistStats,
        },
        upcomingExpiries,
      });
      return;
    }

    // NGO Dashboard Summary
    const [availStats] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS available_listings,
         COALESCE(SUM(sl.available_quantity), 0) AS available_units
       FROM surplus_listings sl
       INNER JOIN food_products fp ON sl.product_id = fp.id
       WHERE sl.listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
         AND sl.available_quantity > 0
         AND fp.expiry_status <> 'EXPIRED'
         AND fp.expiry_date >= CURDATE()`
    );
    const [requestStats] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_requests,
         SUM(CASE WHEN request_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_requests,
         SUM(CASE WHEN request_status = 'ACCEPTED' THEN 1 ELSE 0 END) AS accepted_requests
       FROM donation_requests WHERE ngo_user_id = ?`,
      [user.id]
    );
    const [redistStats] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_allocations,
         SUM(CASE WHEN current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS completed_deliveries,
         COALESCE(SUM(allocated_quantity), 0) AS total_allocated_units
       FROM redistribution_records WHERE ngo_user_id = ?`,
      [user.id]
    );
    const [centreStats] = await query<RowDataPacket[]>(
      `SELECT COUNT(*) AS active_centres FROM donation_centres WHERE is_active = 1`
    );

    res.json({
      role: 'NGO',
      metrics: {
        ...availStats,
        ...requestStats,
        ...redistStats,
        ...centreStats,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/users', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { role, verification_status, q } = req.query;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (role && ['ADMIN', 'DONOR', 'NGO'].includes(String(role))) {
      conditions.push('u.role = ?');
      params.push(String(role));
    }
    if (verification_status && ['PENDING', 'APPROVED', 'REJECTED'].includes(String(verification_status))) {
      conditions.push('u.verification_status = ?');
      params.push(String(verification_status));
    }
    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR dp.organization_name LIKE ? OR np.organization_name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const users = await query<RowDataPacket[]>(
      `SELECT
         u.id, u.full_name, u.email, u.role, u.phone, u.is_active,
         u.verification_status, u.reminder_interval_days, u.created_at,
         dp.organization_name AS donor_org, dp.donor_type, dp.city AS donor_city, dp.pin_code AS donor_pin,
         np.organization_name AS ngo_org, np.registration_number, np.city AS ngo_city,
         np.pin_code AS ngo_pin, np.service_capacity_kg, np.storage_capability
       FROM users u
       LEFT JOIN donor_profiles dp ON u.id = dp.user_id
       LEFT JOIN ngo_profiles np ON u.id = np.user_id
       ${whereClause}
       ORDER BY u.created_at DESC`,
      params
    );

    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/status', requireAuth, requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const { verification_status, is_active } = req.body ?? {};

    if (targetUserId === admin.id && is_active === false) {
      res.status(400).json({ error: 'Administrators cannot deactivate their own active account.' });
      return;
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        `SELECT id, role, full_name, verification_status, is_active FROM users WHERE id = ? FOR UPDATE`,
        [targetUserId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('User not found.'), { statusCode: 404 });
      }
      const target = rows[0];

      const nextVerify =
        verification_status && ['PENDING', 'APPROVED', 'REJECTED'].includes(verification_status)
          ? verification_status
          : target.verification_status;
      const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : target.is_active;

      await conn.execute(
        `UPDATE users SET verification_status = ?, is_active = ? WHERE id = ?`,
        [nextVerify, nextActive, targetUserId]
      );

      if (target.role === 'NGO' && nextVerify === 'APPROVED') {
        await conn.execute(
          `UPDATE ngo_profiles SET verified_by_admin_id = ?, verified_at = NOW() WHERE user_id = ?`,
          [admin.id, targetUserId]
        );
      }

      await conn.execute(
        `INSERT INTO notifications (user_id, notification_type, title, message, related_entity_type, related_entity_id)
         VALUES (?, 'ACCOUNT_VERIFICATION', 'Account Status Updated', ?, 'users', ?)`,
        [
          targetUserId,
          `Your account verification status is ${nextVerify} and active status is ${nextActive ? 'ACTIVE' : 'INACTIVE'}.`,
          targetUserId,
        ]
      );

      await conn.execute(
        `INSERT INTO admin_activity_logs (admin_user_id, action_type, target_table, target_record_id, action_summary)
         VALUES (?, 'UPDATE_USER_STATUS', 'users', ?, ?)`,
        [
          admin.id,
          targetUserId,
          `Set ${target.full_name} (${target.role}) verification=${nextVerify}, active=${Boolean(nextActive)}`,
        ]
      );
    });

    res.json({ message: 'User status updated and logged.' });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/analytics', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const donorCond = user.role === 'DONOR' ? 'WHERE fp.donor_user_id = ?' : '';
    const donorParams = user.role === 'DONOR' ? [user.id] : [];

    // 1. Category-wise Availability & Expiry Breakdown (JOIN + GROUP BY)
    const categoryAvailability = await query<RowDataPacket[]>(
      `SELECT
         fc.id,
         fc.name AS category_name,
         fc.storage_requirement,
         COUNT(DISTINCT fp.id) AS inventory_items,
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'SAFE' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END), 0) AS safe_quantity,
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'EXPIRING_SOON' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END), 0) AS expiring_soon_quantity,
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'EXPIRED' OR fp.is_wasted = 1 THEN fp.quantity ELSE 0 END), 0) AS wasted_quantity
       FROM food_categories fc
       LEFT JOIN food_products fp ON fc.id = fp.category_id ${user.role === 'DONOR' ? 'AND fp.donor_user_id = ?' : ''}
       GROUP BY fc.id, fc.name, fc.storage_requirement
       ORDER BY fc.name ASC`,
      donorParams
    );

    // 2. Active Surplus Availability by Category
    const surplusByCategory = await query<RowDataPacket[]>(
      `SELECT
         fc.name AS category_name,
         COUNT(sl.id) AS listing_count,
         COALESCE(SUM(sl.available_quantity), 0) AS available_quantity,
         COALESCE(SUM(sl.total_quantity - sl.available_quantity), 0) AS allocated_quantity
       FROM food_categories fc
       LEFT JOIN surplus_listings sl
         ON fc.id = sl.category_id
         ${user.role === 'DONOR' ? 'AND sl.donor_user_id = ?' : ''}
       GROUP BY fc.id, fc.name
       HAVING COUNT(sl.id) > 0 OR COALESCE(SUM(sl.available_quantity), 0) >= 0`,
      donorParams
    );

    // 3. Monthly Donation & Redistribution Trends
    const redistWhere =
      user.role === 'DONOR'
        ? 'WHERE rr.donor_user_id = ?'
        : user.role === 'NGO'
        ? 'WHERE rr.ngo_user_id = ?'
        : '';
    const redistParams = user.role === 'ADMIN' ? [] : [user.id];

    const monthlyDonations = await query<RowDataPacket[]>(
      `SELECT
         DATE_FORMAT(rr.created_at, '%Y-%m') AS month_key,
         COUNT(rr.id) AS total_transfers,
         COALESCE(SUM(rr.allocated_quantity), 0) AS allocated_quantity,
         COALESCE(SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN rr.allocated_quantity ELSE 0 END), 0) AS delivered_quantity
       FROM redistribution_records rr
       ${redistWhere}
       GROUP BY DATE_FORMAT(rr.created_at, '%Y-%m')
       ORDER BY month_key ASC`,
      redistParams
    );

    // 4. NGO-wise Donations Breakdown (JOIN + GROUP BY + Subquery-friendly)
    const ngoWhere = user.role === 'NGO' ? 'AND u.id = ?' : user.role === 'DONOR' ? 'AND rr.donor_user_id = ?' : '';
    const ngoParams = user.role === 'ADMIN' ? [] : [user.id];

    const ngoBreakdown = await query<RowDataPacket[]>(
      `SELECT
         u.id AS ngo_user_id,
         np.organization_name AS ngo_name,
         np.city,
         COUNT(rr.id) AS allocation_count,
         SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS delivered_count,
         COALESCE(SUM(rr.allocated_quantity), 0) AS total_allocated_quantity,
         COALESCE(SUM(CASE WHEN rr.current_stage = 'DELIVERED' THEN rr.allocated_quantity ELSE 0 END), 0) AS delivered_quantity
       FROM users u
       INNER JOIN ngo_profiles np ON u.id = np.user_id
       LEFT JOIN redistribution_records rr ON u.id = rr.ngo_user_id
       WHERE u.role = 'NGO' ${ngoWhere}
       GROUP BY u.id, np.organization_name, np.city
       ORDER BY total_allocated_quantity DESC`,
      ngoParams
    );

    // 5. Wastage vs Redistribution Summary
    const [wastageSummary] = await query<RowDataPacket[]>(
      `SELECT
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'EXPIRED' OR fp.is_wasted = 1 THEN fp.quantity ELSE 0 END), 0) AS total_wasted_or_expired,
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'EXPIRING_SOON' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END), 0) AS total_at_risk,
         COALESCE(SUM(CASE WHEN fp.expiry_status = 'SAFE' AND fp.is_wasted = 0 THEN fp.quantity ELSE 0 END), 0) AS total_safe
       FROM food_products fp
       ${donorCond}`,
      donorParams
    );

    res.json({
      categoryAvailability: categoryAvailability.map((r) => ({
        ...r,
        id: Number(r.id),
        inventory_items: Number(r.inventory_items || 0),
        safe_quantity: Number(r.safe_quantity || 0),
        expiring_soon_quantity: Number(r.expiring_soon_quantity || 0),
        wasted_quantity: Number(r.wasted_quantity || 0),
      })),
      surplusByCategory: surplusByCategory.map((r) => ({
        ...r,
        listing_count: Number(r.listing_count || 0),
        available_quantity: Number(r.available_quantity || 0),
        allocated_quantity: Number(r.allocated_quantity || 0),
      })),
      monthlyDonations: monthlyDonations.map((r) => ({
        ...r,
        total_transfers: Number(r.total_transfers || 0),
        allocated_quantity: Number(r.allocated_quantity || 0),
        delivered_quantity: Number(r.delivered_quantity || 0),
      })),
      ngoBreakdown: ngoBreakdown.map((r) => ({
        ...r,
        ngo_user_id: Number(r.ngo_user_id),
        allocation_count: Number(r.allocation_count || 0),
        delivered_count: Number(r.delivered_count || 0),
        total_allocated_quantity: Number(r.total_allocated_quantity || 0),
        delivered_quantity: Number(r.delivered_quantity || 0),
      })),
      wastageSummary: {
        total_wasted_or_expired: Number(wastageSummary?.total_wasted_or_expired || 0),
        total_at_risk: Number(wastageSummary?.total_at_risk || 0),
        total_safe: Number(wastageSummary?.total_safe || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
