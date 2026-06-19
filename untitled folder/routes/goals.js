const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

router.get('/', (req, res) => {
  const userId = req.user.userId;
  const { status } = req.query;
  let query = 'SELECT * FROM goals WHERE userId = ?';
  const params = [userId];
  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }
  query += ' ORDER BY createdAt DESC';
  db.all(query, params, (err, list) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ goals: list });
  });
});

router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('targetAmount').isFloat({ min: 0.01 }),
    body('currentAmount').optional().isFloat({ min: 0 }),
    body('targetDate').notEmpty()
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = req.user.userId;
    const { name, targetAmount, currentAmount = 0, targetDate, description } = req.body;
    if (currentAmount > targetAmount)
      return res.status(400).json({ error: 'Current amount cannot exceed target amount' });
    db.run(
      'INSERT INTO goals (userId, name, targetAmount, currentAmount, targetDate, description) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, name, targetAmount, currentAmount, targetDate, description || null],
      function (err) {
        if (err) return res.status(500).json({ error: 'Error creating goal' });
        db.get('SELECT * FROM goals WHERE id = ?', [this.lastID], (e, row) => {
          if (e) return res.status(500).json({ error: 'Error fetching goal' });
          res.status(201).json({ message: 'Created', goal: row });
        });
      }
    );
  }
);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty(),
    body('targetAmount').optional().isFloat({ min: 0.01 }),
    body('currentAmount').optional().isFloat({ min: 0 }),
    body('targetDate').optional().notEmpty(),
    body('status').optional().isIn(['active', 'completed', 'cancelled'])
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = req.user.userId;
    const goalId = req.params.id;
    db.get('SELECT * FROM goals WHERE id = ? AND userId = ?', [goalId, userId], (err, goal) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!goal) return res.status(404).json({ error: 'Not found' });
      const { name, targetAmount, currentAmount, targetDate, description, status } = req.body;
      const newCurrent = currentAmount !== undefined ? currentAmount : goal.currentAmount;
      const newTarget = targetAmount !== undefined ? targetAmount : goal.targetAmount;
      if (newCurrent > newTarget) return res.status(400).json({ error: 'Current exceeds target' });
      let newStatus = status !== undefined ? status : goal.status;
      if (newCurrent >= newTarget && newStatus === 'active') newStatus = 'completed';
      const fields = [];
      const values = [];
      if (name !== undefined) {
        fields.push('name = ?');
        values.push(name);
      }
      if (targetAmount !== undefined) {
        fields.push('targetAmount = ?');
        values.push(targetAmount);
      }
      if (currentAmount !== undefined) {
        fields.push('currentAmount = ?');
        values.push(currentAmount);
      }
      if (targetDate !== undefined) {
        fields.push('targetDate = ?');
        values.push(targetDate);
      }
      if (description !== undefined) {
        fields.push('description = ?');
        values.push(description);
      }
      if (newStatus !== undefined) {
        fields.push('status = ?');
        values.push(newStatus);
      }
      fields.push('updatedAt = CURRENT_TIMESTAMP');
      values.push(goalId, userId);
      db.run(`UPDATE goals SET ${fields.join(', ')} WHERE id = ? AND userId = ?`, values, function (uErr) {
        if (uErr) return res.status(500).json({ error: 'Error updating goal' });
        db.get('SELECT * FROM goals WHERE id = ?', [goalId], (gErr, updated) => {
          if (gErr) return res.status(500).json({ error: 'Error fetching updated' });
          res.json({ message: 'Updated', goal: updated });
        });
      });
    });
  }
);

router.delete('/:id', (req, res) => {
  const userId = req.user.userId;
  const goalId = req.params.id;
  db.get('SELECT id FROM goals WHERE id = ? AND userId = ?', [goalId, userId], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    db.run('DELETE FROM goals WHERE id = ? AND userId = ?', [goalId, userId], function (dErr) {
      if (dErr) return res.status(500).json({ error: 'Error deleting goal' });
      res.json({ message: 'Deleted' });
    });
  });
});

module.exports = router;


