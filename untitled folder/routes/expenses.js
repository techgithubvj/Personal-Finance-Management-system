const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

// GET ALL EXPENSES
router.get('/', (req, res) => {
  const userId = req.user.userId;
  const { category, startDate, endDate, limit } = req.query;

  let query = 'SELECT * FROM expenses WHERE userId = ?';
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

  db.all(query, params, (err, expenses) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ expenses });
  });
});

// GET SINGLE EXPENSE
router.get('/:id', (req, res) => {
  const userId = req.user.userId;
  const expenseId = req.params.id;

  db.get('SELECT * FROM expenses WHERE id = ? AND userId = ?', [expenseId, userId], (err, expense) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    res.json({ expense });
  });
});

// CREATE EXPENSE
router.post(
  '/',
  [
    body('category').trim().notEmpty(),
    body('amount').isFloat({ min: 0.01 }),
    body('date').notEmpty(),
    body('description').optional().trim()
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const userId = req.user.userId;
    const { category, amount, description, date } = req.body;

    db.run(
      'INSERT INTO expenses (userId, category, amount, description, date) VALUES (?, ?, ?, ?, ?)',
      [userId, category, amount, description || null, date],
      function (err) {
        if (err) return res.status(500).json({ error: 'Error creating expense' });

        db.get('SELECT * FROM expenses WHERE id = ?', [this.lastID], (err, expense) => {
          if (err) return res.status(500).json({ error: 'Error fetching expense' });
          res.status(201).json({ message: 'Expense created successfully', expense });
        });
      }
    );
  }
);

// UPDATE EXPENSE
router.put(
  '/:id',
  [
    body('category').optional().trim().notEmpty(),
    body('amount').optional().isFloat({ min: 0.01 }),
    body('date').optional().notEmpty(),
    body('description').optional().trim()
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const userId = req.user.userId;
    const expenseId = req.params.id;
    const { category, amount, description, date } = req.body;

    db.get('SELECT * FROM expenses WHERE id = ? AND userId = ?', [expenseId, userId], (err, expense) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!expense) return res.status(404).json({ error: 'Expense not found' });

      const updateFields = [];
      const updateValues = [];

      if (category) { updateFields.push('category = ?'); updateValues.push(category); }
      if (amount !== undefined) { updateFields.push('amount = ?'); updateValues.push(amount); }
      if (description !== undefined) { updateFields.push('description = ?'); updateValues.push(description); }
      if (date) { updateFields.push('date = ?'); updateValues.push(date); }

      updateFields.push('updatedAt = CURRENT_TIMESTAMP');
      updateValues.push(expenseId, userId);

      db.run(
        `UPDATE expenses SET ${updateFields.join(', ')} WHERE id = ? AND userId = ?`,
        updateValues,
        function (err) {
          if (err) return res.status(500).json({ error: 'Error updating expense' });

          db.get('SELECT * FROM expenses WHERE id = ?', [expenseId], (err, updatedExpense) => {
            if (err) return res.status(500).json({ error: 'Error fetching updated expense' });
            res.json({ message: 'Expense updated successfully', expense: updatedExpense });
          });
        }
      );
    });
  }
);

// DELETE EXPENSE
router.delete('/:id', (req, res) => {
  const userId = req.user.userId;
  const expenseId = req.params.id;

  db.get('SELECT * FROM expenses WHERE id = ? AND userId = ?', [expenseId, userId], (err, expense) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!expense) return res.status(404).json({ error: 'Expense not found' });

    db.run('DELETE FROM expenses WHERE id = ? AND userId = ?', [expenseId, userId], err => {
      if (err) return res.status(500).json({ error: 'Error deleting expense' });
      res.json({ message: 'Expense deleted successfully' });
    });
  });
});

// EXPENSE STATS SUMMARY
router.get('/stats/summary', (req, res) => {
  const userId = req.user.userId;
  const { startDate, endDate } = req.query;

  let query = 'SELECT SUM(amount) as total, COUNT(*) as count FROM expenses WHERE userId = ?';
  const params = [userId];

  if (startDate) { query += ' AND date >= ?'; params.push(startDate); }
  if (endDate) { query += ' AND date <= ?'; params.push(endDate); }

  db.get(query, params, (err, stats) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ total: stats?.total || 0, count: stats?.count || 0 });
  });
});

module.exports = router;
