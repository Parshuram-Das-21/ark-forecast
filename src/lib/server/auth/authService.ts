import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { hashPassword, verifyPassword } from '$lib/server/auth/password';

interface AuthUserRow extends RowDataPacket {
  id: number;
  customerId: number;
  email: string;
  passwordHash: string | null;
  status: 'invited' | 'active' | 'disabled';
}

const getUserByEmail = async (email: string): Promise<AuthUserRow | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<AuthUserRow[]>(
    `
      SELECT
        id,
        customer_id AS customerId,
        email,
        password_hash AS passwordHash,
        status
      FROM users
      WHERE LOWER(email) = LOWER(?)
      LIMIT 1
    `,
    [email.trim()]
  );

  return rows[0] ?? null;
};

export const authenticateUser = async (email: string, password: string): Promise<{ userId: number; customerId: number } | null> => {
  const user = await getUserByEmail(email);
  if (!user || user.status === 'disabled') {
    return null;
  }

  if (!verifyPassword(password, user.passwordHash)) {
    return null;
  }

  return {
    userId: user.id,
    customerId: user.customerId
  };
};

export const setUserPassword = async (email: string, password: string): Promise<{ userId: number; customerId: number } | null> => {
  const user = await getUserByEmail(email);
  if (!user || user.status === 'disabled') {
    return null;
  }

  const pool = getArkDashboardPool();
  const passwordHash = hashPassword(password);
  await pool.query(
    `
      UPDATE users
      SET password_hash = ?, status = 'active', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `,
    [passwordHash, user.id]
  );

  return {
    userId: user.id,
    customerId: user.customerId
  };
};
