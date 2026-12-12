import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { query, withTransaction } from '../config/db.js';
import {
  AuthenticatedRequest,
  requireAuth,
  signAuthToken,
  UserRole,
} from '../middleware/auth.js';

const router = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.get('/bootstrap-status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT COUNT(*) AS admin_count FROM users WHERE role = 'ADMIN'`
    );
    const adminCount = Number(rows[0]?.admin_count || 0);
    const hasPasscodeEnv = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim());

    res.json({
      needsAdminSetup: adminCount === 0,
      adminCount,
      requiresEnvPasscode: hasPasscodeEnv,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/bootstrap-admin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { full_name, email, password, phone, passcode } = req.body ?? {};
    const configuredPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim() || '';

    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ error: 'Full name is required (min 2 characters).' });
      return;
    }
    if (!email || typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'A valid administrator email address is required.' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    if (configuredPasscode && passcode !== configuredPasscode) {
      res.status(403).json({ error: 'Invalid administrator bootstrap passcode.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const createdAdmin = await withTransaction(async (conn) => {
      const [existingAdmins] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM users WHERE role = 'ADMIN' FOR UPDATE`
      );
      if (existingAdmins.length > 0 && !configuredPasscode) {
        throw Object.assign(new Error('An administrator account has already been claimed.'), {
          statusCode: 409,
        });
      }

      const [existingEmail] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM users WHERE email = ?`,
        [email.trim().toLowerCase()]
      );
      if (existingEmail.length > 0) {
        throw Object.assign(new Error('An account with this email already exists.'), {
          statusCode: 409,
        });
      }

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO users (full_name, email, password_hash, role, phone, is_active, verification_status, reminder_interval_days)
         VALUES (?, ?, ?, 'ADMIN', ?, 1, 'APPROVED', 3)`,
        [full_name.trim(), email.trim().toLowerCase(), passwordHash, phone ? String(phone).trim() : null]
      );

      const adminId = result.insertId;
      await conn.execute(
        `INSERT INTO admin_activity_logs (admin_user_id, action_type, target_table, target_record_id, action_summary)
         VALUES (?, 'ADMIN_BOOTSTRAP', 'users', ?, ?)`,
        [adminId, adminId, `Initial administrator account claimed for ${email.trim().toLowerCase()}`]
      );

      return {
        id: adminId,
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        role: 'ADMIN' as UserRole,
        verification_status: 'APPROVED' as const,
      };
    });

    const token = signAuthToken(createdAdmin);
    res.status(201).json({
      message: 'Administrator account created and signed in.',
      token,
      user: createdAdmin,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body ?? {};
    const {
      full_name,
      email,
      password,
      role,
      phone,
      reminder_interval_days,
      organization_name,
      donor_type,
      registration_number,
      address,
      city,
      state,
      pin_code,
      fssai_license_no,
      default_pickup_window,
      service_capacity_kg,
      preferred_categories,
      storage_capability,
    } = body;

    if (role !== 'DONOR' && role !== 'NGO') {
      res.status(403).json({
        error: 'Public registration is restricted to DONOR and NGO roles only.',
      });
      return;
    }

    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!email || typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!organization_name || !address || !city || !state || !pin_code) {
      res.status(400).json({
        error: 'Organization/household name, address, city, state, and PIN code are required.',
      });
      return;
    }
    if (role === 'NGO' && (!registration_number || String(registration_number).trim().length < 3)) {
      res.status(400).json({ error: 'NGO registration number is required.' });
      return;
    }

    const reminderDays = Math.min(30, Math.max(1, Number(reminder_interval_days || 3)));
    const passwordHash = await bcrypt.hash(password, 10);
    const verificationStatus = role === 'NGO' ? 'PENDING' : 'APPROVED';

    const createdUser = await withTransaction(async (conn) => {
      const [existing] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM users WHERE email = ?`,
        [email.trim().toLowerCase()]
      );
      if (existing.length > 0) {
        throw Object.assign(new Error('An account with this email is already registered.'), {
          statusCode: 409,
        });
      }

      if (role === 'NGO') {
        const [existingReg] = await conn.execute<RowDataPacket[]>(
          `SELECT id FROM ngo_profiles WHERE registration_number = ?`,
          [String(registration_number).trim()]
        );
        if (existingReg.length > 0) {
          throw Object.assign(new Error('This NGO registration number is already registered.'), {
            statusCode: 409,
          });
        }
      }

      const [userRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO users (full_name, email, password_hash, role, phone, is_active, verification_status, reminder_interval_days)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          full_name.trim(),
          email.trim().toLowerCase(),
          passwordHash,
          role,
          phone ? String(phone).trim() : null,
          verificationStatus,
          reminderDays,
        ]
      );

      const userId = userRes.insertId;

      if (role === 'DONOR') {
        const validDonorTypes = ['INDIVIDUAL', 'RESTAURANT', 'GROCERY_STORE', 'CATERER', 'BAKERY'];
        const safeDonorType = validDonorTypes.includes(donor_type) ? donor_type : 'INDIVIDUAL';
        await conn.execute(
          `INSERT INTO donor_profiles (user_id, organization_name, donor_type, address, city, state, pin_code, fssai_license_no, default_pickup_window)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            String(organization_name).trim(),
            safeDonorType,
            String(address).trim(),
            String(city).trim(),
            String(state).trim(),
            String(pin_code).trim(),
            fssai_license_no ? String(fssai_license_no).trim() : null,
            default_pickup_window ? String(default_pickup_window).trim() : '09:00 AM - 06:00 PM',
          ]
        );
      } else {
        const validStorage = ['AMBIENT', 'REFRIGERATED', 'FROZEN', 'ALL'];
        const safeStorage = validStorage.includes(storage_capability) ? storage_capability : 'AMBIENT';
        const capacity = Math.max(1, Number(service_capacity_kg || 100));
        await conn.execute(
          `INSERT INTO ngo_profiles (user_id, organization_name, registration_number, address, city, state, pin_code, service_capacity_kg, preferred_categories, storage_capability)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            String(organization_name).trim(),
            String(registration_number).trim(),
            String(address).trim(),
            String(city).trim(),
            String(state).trim(),
            String(pin_code).trim(),
            capacity,
            preferred_categories ? String(preferred_categories).trim() : null,
            safeStorage,
          ]
        );

        // Notify admins of pending NGO verification
        const [admins] = await conn.execute<RowDataPacket[]>(
          `SELECT id FROM users WHERE role = 'ADMIN' AND is_active = 1`
        );
        for (const admin of admins) {
          await conn.execute(
            `INSERT INTO notifications (user_id, notification_type, title, message, related_entity_type, related_entity_id)
             VALUES (?, 'ACCOUNT_VERIFICATION', ?, ?, 'users', ?)`,
            [
              admin.id,
              'New NGO Pending Verification',
              `${String(organization_name).trim()} (${String(registration_number).trim()}) registered and awaits verification.`,
              userId,
            ]
          );
        }
      }

      return {
        id: userId,
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        role: role as UserRole,
        verification_status: verificationStatus,
        reminder_interval_days: reminderDays,
      };
    });

    const token = signAuthToken(createdUser);
    res.status(201).json({
      message:
        role === 'NGO'
          ? 'NGO account registered. Verification by an administrator is pending before submitting requests.'
          : 'Donor account registered successfully.',
      token,
      user: createdUser,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT id, full_name, email, password_hash, role, phone, is_active, verification_status, reminder_interval_days
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const userRow = rows[0];
    const passwordMatches = await bcrypt.compare(password, String(userRow.password_hash));
    if (!passwordMatches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!userRow.is_active) {
      res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
      return;
    }

    const userObj = {
      id: Number(userRow.id),
      full_name: String(userRow.full_name),
      email: String(userRow.email),
      role: userRow.role as UserRole,
      phone: userRow.phone ? String(userRow.phone) : null,
      verification_status: userRow.verification_status,
      reminder_interval_days: Number(userRow.reminder_interval_days || 3),
    };

    const token = signAuthToken(userObj);
    res.json({ token, user: userObj });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const [baseRow] = await query<RowDataPacket[]>(
      `SELECT id, full_name, email, role, phone, is_active, verification_status, reminder_interval_days, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [user.id]
    );

    let profile: RowDataPacket | null = null;
    if (user.role === 'DONOR') {
      const rows = await query<RowDataPacket[]>(
        `SELECT * FROM donor_profiles WHERE user_id = ? LIMIT 1`,
        [user.id]
      );
      profile = rows[0] || null;
    } else if (user.role === 'NGO') {
      const rows = await query<RowDataPacket[]>(
        `SELECT * FROM ngo_profiles WHERE user_id = ? LIMIT 1`,
        [user.id]
      );
      profile = rows[0] || null;
    }

    res.json({ user: baseRow, profile });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const body = req.body ?? {};
    const reminderDays = Math.min(30, Math.max(1, Number(body.reminder_interval_days || user.reminder_interval_days || 3)));

    const fullNameClean = body.full_name ? String(body.full_name).trim() : user.full_name;
    if (fullNameClean.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }

    const validDonorTypes = new Set(['INDIVIDUAL', 'RESTAURANT', 'GROCERY_STORE', 'CATERER', 'BAKERY']);
    const validStorage = new Set(['AMBIENT', 'REFRIGERATED', 'FROZEN', 'ALL']);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE users
         SET full_name = ?, phone = ?, reminder_interval_days = ?
         WHERE id = ?`,
        [
          fullNameClean,
          body.phone ? String(body.phone).trim() : null,
          reminderDays,
          user.id,
        ]
      );

      if (user.role === 'DONOR' && body.organization_name) {
        const safeDonorType = validDonorTypes.has(String(body.donor_type))
          ? String(body.donor_type)
          : 'INDIVIDUAL';
        await conn.execute(
          `UPDATE donor_profiles
           SET organization_name = ?, donor_type = ?, address = ?, city = ?, state = ?, pin_code = ?, fssai_license_no = ?, default_pickup_window = ?
           WHERE user_id = ?`,
          [
            String(body.organization_name).trim(),
            safeDonorType,
            String(body.address || '').trim(),
            String(body.city || '').trim(),
            String(body.state || '').trim(),
            String(body.pin_code || '').trim(),
            body.fssai_license_no ? String(body.fssai_license_no).trim() : null,
            body.default_pickup_window ? String(body.default_pickup_window).trim() : null,
            user.id,
          ]
        );
      } else if (user.role === 'NGO' && body.organization_name) {
        const safeStorage = validStorage.has(String(body.storage_capability))
          ? String(body.storage_capability)
          : 'AMBIENT';
        await conn.execute(
          `UPDATE ngo_profiles
           SET organization_name = ?, address = ?, city = ?, state = ?, pin_code = ?, service_capacity_kg = ?, preferred_categories = ?, storage_capability = ?
           WHERE user_id = ?`,
          [
            String(body.organization_name).trim(),
            String(body.address || '').trim(),
            String(body.city || '').trim(),
            String(body.state || '').trim(),
            String(body.pin_code || '').trim(),
            Math.max(1, Number(body.service_capacity_kg || 100)),
            body.preferred_categories ? String(body.preferred_categories).trim() : null,
            safeStorage,
            user.id,
          ]
        );
      }
    });

    res.json({ message: 'Profile and reminder preferences updated successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
