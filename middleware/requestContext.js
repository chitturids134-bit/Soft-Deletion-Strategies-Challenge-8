const db = require('../db');

async function requestContext(req, res, next) {
  try {
    const tenantId = Number(req.header('x-tenant-id'));
    const userId = Number(req.header('x-user-id'));

    if (!Number.isInteger(tenantId) || !Number.isInteger(userId)) {
      return res.status(400).json({
        error: 'Missing request context. Provide x-tenant-id and x-user-id headers.'
      });
    }

    const { rows } = await db.query(
      `SELECT id, tenant_id, role
       FROM users
       WHERE id = $1 AND tenant_id = $2`,
      [userId, tenantId]
    );

    if (rows.length === 0) {
      return res.status(403).json({ error: 'Invalid tenant/user context.' });
    }

    req.context = {
      tenantId,
      userId: rows[0].id,
      role: rows[0].role
    };

    return next();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to build request context.' });
  }
}

module.exports = requestContext;
