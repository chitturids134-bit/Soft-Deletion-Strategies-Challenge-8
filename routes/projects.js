const express = require('express');
const router = express.Router();
const db = require('../db');

function mapProject(projectRow) {
  return {
    id: projectRow.id,
    tenant_id: projectRow.tenant_id,
    owner_user_id: projectRow.owner_user_id,
    name: projectRow.name,
    description: projectRow.description,
    status: projectRow.status,
    budget: projectRow.budget,
    created_at: projectRow.created_at
  };
}

// List projects scoped by tenant and role
router.get('/', async (req, res) => {
  try {
    const { tenantId, userId, role } = req.context;
    let queryText = `SELECT p.*
                     FROM projects p
                     WHERE p.tenant_id = $1`;
    let params = [tenantId];

    if (role === 'manager') {
      queryText += ` AND (
        p.owner_user_id = $2 OR
        p.owner_user_id IN (
          SELECT u.id FROM users u
          WHERE u.tenant_id = $1 AND u.manager_id = $2
        )
      )`;
      params = [tenantId, userId];
    } else if (role === 'user') {
      queryText += ' AND p.owner_user_id = $2';
      params = [tenantId, userId];
    }

    queryText += ' ORDER BY p.id';
    const { rows } = await db.query(queryText, params);
    res.json(rows.map(mapProject));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to find projects.' });
  }
});

// Specific project details
router.get('/:id', async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const { tenantId, userId, role } = req.context;
    const { rows } = await db.query(
      'SELECT * FROM projects WHERE id = $1 AND tenant_id = $2',
      [projectId, tenantId]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const project = rows[0];

    if (role === 'user' && project.owner_user_id !== userId) {
      return res.status(403).json({ error: 'Users can only access their own projects.' });
    }

    if (role === 'manager') {
      const teamCheck = await db.query(
        `SELECT 1
         FROM users
         WHERE tenant_id = $1 AND id = $2 AND manager_id = $3`,
        [tenantId, project.owner_user_id, userId]
      );

      const managesOwner = teamCheck.rows.length > 0;
      const ownsProject = project.owner_user_id === userId;

      if (!managesOwner && !ownsProject) {
        return res.status(403).json({ error: 'Managers can only access team projects.' });
      }
    }

    res.json(mapProject(project));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve project info.' });
  }
});

module.exports = router;
