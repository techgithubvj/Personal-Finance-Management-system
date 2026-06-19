const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

router.get('/', (req, res) => {
  const userId = req.user.userId;
  const { category, startDate, endDate, limit } = req.query;
  let query = 'SELECT * FROM income WHERE userId = ?';
  const params = [userId];
  if (category && category !== 'all') {
    query += ' AND category = ?';
    params.push(category);
  }
  if (startDate) {
    query += ' AND date >= ?';
    params.push(startDate);
  }
  if (endDate) {
    query += ' AND date <= ?';
    params.push(endDate);
  }
  query += ' ORDER BY date DESC, createdAt DESC';
  if (limit) {
    query += ' LIMIT ?';
    params.push(parseInt(limit));
  }
  db.all(query, params, (err, list) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ income: list });
  });
});

router.post(
  '/',
  [body('category').trim().notEmpty(), body('amount').isFloat({ min: 0.01 }), body('date').notEmpty()],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = req.user.userId;
    const { category, amount, description, date } = req.body;
    db.run(
      'INSERT INTO income (userId, category, amount, description, date) VALUES (?, ?, ?, ?, ?)',
      [userId, category, amount, description || null, date],
      function (err) {
        if (err) return res.status(500).json({ error: 'Error creating income' });
        db.get('SELECT * FROM income WHERE id = ?', [this.lastID], (e, row) => {
          if (e) return res.status(500).json({ error: 'Error fetching income' });
          res.status(201).json({ message: 'Created', income: row });
        });
      }
    );
  }
);

router.put(
  '/:id',
  [
    body('category').optional().trim().notEmpty(),
    body('amount').optional().isFloat({ min: 0.01 }),
    body('date').optional().notEmpty()
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = req.user.userId;
    const incomeId = req.params.id;
    db.get('SELECT * FROM income WHERE id = ? AND userId = ?', [incomeId, userId], (err, inc) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!inc) return res.status(404).json({ error: 'Not found' });
      const { category, amount, description, date } = req.body;
      const fields = [];
      const values = [];
      if (category !== undefined) {
        fields.push('category = ?');
        values.push(category);
      }
      if (amount !== undefined) {
        fields.push('amount = ?');
        values.push(amount);
      }
      if (description !== undefined) {
        fields.push('description = ?');
        values.push(description);
      }
      if (date !== undefined) {
        fields.push('date = ?');
        values.push(date);
      }
      fields.push('updatedAt = CURRENT_TIMESTAMP');
      values.push(incomeId, userId);
      db.run(`UPDATE income SET ${fields.join(', ')} WHERE id = ? AND userId = ?`, values, function (uErr) {
        if (uErr) return res.status(500).json({ error: 'Error updating' });
        db.get('SELECT * FROM income WHERE id = ?', [incomeId], (gErr, updated) => {
          if (gErr) return res.status(500).json({ error: 'Error fetching updated' });
          res.json({ message: 'Updated', income: updated });
        });
      });
    });
  }
);

router.delete('/:id', (req, res) => {
  const userId = req.user.userId;
  const incomeId = req.params.id;
  db.get('SELECT id FROM income WHERE id = ? AND userId = ?', [incomeId, userId], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    db.run('DELETE FROM income WHERE id = ? AND userId = ?', [incomeId, userId], function (dErr) {
      if (dErr) return res.status(500).json({ error: 'Error deleting' });
      res.json({ message: 'Deleted' });
    });
  });
});

module.exports = router;