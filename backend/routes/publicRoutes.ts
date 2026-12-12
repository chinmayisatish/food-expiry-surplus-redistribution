import { Router, Request, Response, NextFunction } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { checkDatabaseHealth, query, DbUnavailableError } from '../config/db.js';

const router = Router();

router.get('/health', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const health = await checkDatabaseHealth();
    res.json(health);
  } catch (err) {
    next(err);
  }
});

router.get('/public/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const health = await checkDatabaseHealth();
    if (!health.connected || !health.schemaReady) {
      res.json({
        connected: false,
        schemaReady: health.schemaReady,
        status: health.status,
        message: health.message,
        stats: null,
      });
      return;
    }

    const [userCounts] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_users,
         SUM(CASE WHEN role = 'DONOR' THEN 1 ELSE 0 END) AS total_donors,
         SUM(CASE WHEN role = 'NGO' AND verification_status = 'APPROVED' THEN 1 ELSE 0 END) AS verified_ngos
       FROM users
       WHERE is_active = 1`
    );

    const [surplusCounts] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS active_listings,
         COALESCE(SUM(available_quantity), 0) AS total_available_units
       FROM surplus_listings
       WHERE listing_status IN ('AVAILABLE', 'PARTIALLY_ALLOCATED')
         AND available_quantity > 0`
    );

    const [redistributionCounts] = await query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total_redistributions,
         SUM(CASE WHEN current_stage = 'DELIVERED' THEN 1 ELSE 0 END) AS completed_deliveries,
         COALESCE(SUM(CASE WHEN current_stage = 'DELIVERED' THEN allocated_quantity ELSE 0 END), 0) AS delivered_units
       FROM redistribution_records`
    );

    const [centreCounts] = await query<RowDataPacket[]>(
      `SELECT COUNT(*) AS active_centres FROM donation_centres WHERE is_active = 1`
    );

    res.json({
      connected: true,
      schemaReady: true,
      status: 'connected',
      stats: {
        totalUsers: Number(userCounts?.total_users || 0),
        totalDonors: Number(userCounts?.total_donors || 0),
        verifiedNgos: Number(userCounts?.verified_ngos || 0),
        activeListings: Number(surplusCounts?.active_listings || 0),
        totalAvailableUnits: Number(surplusCounts?.total_available_units || 0),
        totalRedistributions: Number(redistributionCounts?.total_redistributions || 0),
        completedDeliveries: Number(redistributionCounts?.completed_deliveries || 0),
        deliveredUnits: Number(redistributionCounts?.delivered_units || 0),
        activeCentres: Number(centreCounts?.active_centres || 0),
      },
    });
  } catch (err) {
    if (err instanceof DbUnavailableError) {
      res.json({
        connected: false,
        schemaReady: false,
        status: 'connection_error',
        message: err.message,
        stats: null,
      });
      return;
    }
    next(err);
  }
});

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await query<RowDataPacket[]>(
      `SELECT id, name, storage_requirement, default_shelf_life_days, handling_guidelines
       FROM food_categories
       ORDER BY name ASC`
    );
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

export default router;
