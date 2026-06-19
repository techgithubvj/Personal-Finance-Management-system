const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

router.get('/summary', (req, res) => {
  const userId = req.user.userId;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

  db.get(
    'SELECT COALESCE(SUM(amount), 0) as total FROM income WHERE userId = ? AND date >= ? AND date <= ?',
    [userId, start, end],
    (iErr, inc) => {
      if (iErr) return res.status(500).json({ error: 'Database error' });
      db.get(
        'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE userId = ? AND date >= ? AND date <= ?',
        [userId, start, end],
        (eErr, exp) => {
          if (eErr) return res.status(500).json({ error: 'Database error' });
          db.get(
            'SELECT (SELECT COALESCE(SUM(amount), 0) FROM income WHERE userId = ?) - (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE userId = ?) as balance',
            [userId, userId],
            (bErr, bal) => {
              if (bErr) return res.status(500).json({ error: 'Database error' });
              db.all(
                `SELECT 'expense' as type, id, category, amount, description, date, createdAt FROM expenses WHERE userId = ?
                 UNION ALL
                 SELECT 'income' as type, id, category, amount, description, date, createdAt FROM income WHERE userId = ?
                 ORDER BY date DESC, createdAt DESC LIMIT 5`,
                [userId, userId],
                (tErr, txns) => {
                  if (tErr) return res.status(500).json({ error: 'Database error' });
                  res.json({
                    balance: bal?.balance || 0,
                    totalIncome: inc?.total || 0,
                    totalExpenses: exp?.total || 0,
                    savings: (inc?.total || 0) - (exp?.total || 0),
                    transactions: txns || []
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

router.get('/monthly-stats', (req, res) => {
  const userId = req.user.userId;
  const months = parseInt(req.query.months || 6);
  const now = new Date();
  const items = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    items.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleString('default', { month: 'short' }) });
  }
  const promises = items.map(({ y, m }) => {
    const s = new Date(y, m, 1).toISOString().split('T')[0];
    const e = new Date(y, m + 1, 0).toISOString().split('T')[0];
    return Promise.all([
      new Promise((resolve, reject) =>
        db.get(
          'SELECT COALESCE(SUM(amount), 0) as total FROM income WHERE userId = ? AND date >= ? AND date <= ?',
          [userId, s, e],
          (err, r) => (err ? reject(err) : resolve(r.total || 0))
        )
      ),
      new Promise((resolve, reject) =>
        db.get(
          'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE userId = ? AND date >= ? AND date <= ?',
          [userId, s, e],
          (err, r) => (err ? reject(err) : resolve(r.total || 0))
        )
      )
    ]);
  });
  Promise.all(promises)
    .then(rows => {
      const stats = items.map((it, i) => ({ label: it.label, income: rows[i][0], expenses: rows[i][1] }));
      res.json({ stats });
    })
    .catch(() => res.status(500).json({ error: 'Database error' }));
});

module.exports = router;


