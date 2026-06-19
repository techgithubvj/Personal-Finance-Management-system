const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

router.get('/category-breakdown', (req, res) => {
  const userId = req.user.userId;
  const { startDate, endDate } = req.query;
  let q = 'SELECT category, SUM(amount) as total, COUNT(*) as count FROM expenses WHERE userId = ?';
  const p = [userId];
  if (startDate) {
    q += ' AND date >= ?';
    p.push(startDate);
  }
  if (endDate) {
    q += ' AND date <= ?';
    p.push(endDate);
  }
  q += ' GROUP BY category ORDER BY total DESC';
  db.all(q, p, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    const total = rows.reduce((s, r) => s + r.total, 0);
    res.json({
      breakdown: rows.map(r => ({ ...r, percentage: total ? Number(((r.total / total) * 100).toFixed(1)) : 0 })),
      total
    });
  });
});

router.get('/summary', (req, res) => {
  const userId = req.user.userId;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  db.get(
    `SELECT category, SUM(amount) as total FROM expenses WHERE userId = ? AND date >= ? AND date <= ?
     GROUP BY category ORDER BY total DESC LIMIT 1`,
    [userId, start, end],
    (err, top) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      db.get(
        'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE userId = ? AND date >= ? AND date <= ?',
        [userId, start, end],
        (e2, exp) => {
          if (e2) return res.status(500).json({ error: 'Database error' });
          db.get(
            'SELECT COALESCE(SUM(amount), 0) as total FROM income WHERE userId = ? AND date >= ? AND date <= ?',
            [userId, start, end],
            (e3, inc) => {
              if (e3) return res.status(500).json({ error: 'Database error' });
              const today = now.getDate();
              const avgDaily = today ? (exp.total || 0) / today : 0;
              const rate = inc.total ? Number((((inc.total - (exp.total || 0)) / inc.total) * 100).toFixed(1)) : 0;
              res.json({
                topCategory: top
                  ? {
                      name: top.category,
                      percentage: exp.total ? Number(((top.total / exp.total) * 100).toFixed(1)) : 0
                    }
                  : null,
                averageDaily: Number(avgDaily.toFixed(2)),
                savingsRate: rate,
                spendingStreak: 0
              });
            }
          );
        }
      );
    }
  );
});

module.exports = router;


