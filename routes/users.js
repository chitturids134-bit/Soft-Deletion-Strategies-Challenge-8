const express = require('express');
const router = express.Router();
const db = require('../db');

function mapUserForRole(userRow, role) {
  const base = {
    id: userRow.id,
    tenant_id: userRow.tenant_id,
    full_name: userRow.full_name,
    email: userRow.email,
    role: userRow.role,
    manager_id: userRow.manager_id,
    created_at: userRow.created_at
  };

  if (role === 'admin') {
    base.salary = userRow.salary;
  }

  return base;
}

// List users scoped by tenant and role
router.get('/', async (req, res) => {
  try {
    const { tenantId, userId, role } = req.context;
    let queryText = `SELECT * FROM users WHERE tenant_id = $1`;
    let params = [tenantId];

    if (role === 'manager') {
      queryText += ` AND (manager_id = $2 OR id = $2)`;
      params = [tenantId, userId];
    } else if (role === 'user') {
      queryText += ` AND id = $2`;
      params = [tenantId, userId];
    }

    queryText += ' ORDER BY id';

    const { rows } = await db.query(queryText, params);
    res.json(rows.map((row) => mapUserForRole(row, role)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve users.' });
  }
});

// Single user profile view
router.get('/:id', async (req, res) => {
  try {
    const requestedId = Number(req.params.id);
    const { tenantId, userId, role } = req.context;
    const { rows } = await db.query(
      'SELECT * FROM users WHERE id = $1 AND tenant_id = $2',
      [requestedId, tenantId]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const target = rows[0];
    const sameUser = target.id === userId;

    if (role === 'user' && !sameUser) {
      return res.status(403).json({ error: 'Users can only access their own profile.' });
    }

    if (role === 'manager') {
      const isDirectReport = target.manager_id === userId;
      if (!sameUser && !isDirectReport) {
        return res.status(403).json({ error: 'Managers can only access their team profiles.' });
      }
    }

    res.json(mapUserForRole(target, role));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to find user.' });
  }
});

module.exports = router;
