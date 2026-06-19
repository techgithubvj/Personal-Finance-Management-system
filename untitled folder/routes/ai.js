const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

// Simple heuristic-based AI-like recommendations (mock, fast, no external calls)
router.get('/recommendations', (req, res) => {
  const userId = req.user.userId;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

  // Fetch monthly income/expenses and category breakdown to generate suggestions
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
          db.all(
            `SELECT category, SUM(amount) as total
             FROM expenses WHERE userId = ? AND date >= ? AND date <= ?
             GROUP BY category ORDER BY total DESC`,
            [userId, start, end],
            (bErr, cats) => {
              if (bErr) return res.status(500).json({ error: 'Database error' });
              const income = inc.total || 0;
              const expenses = exp.total || 0;
              const savings = income - expenses;
              const suggestions = [];

              if (income <= 0 && expenses <= 0) {
                suggestions.push({
                  title: 'Start Tracking',
                  detail:
                    'No transactions yet. Add your first income and some expenses to receive tailored recommendations.'
                });
              }

              if (income > 0 && savings < income * 0.1) {
                suggestions.push({
                  title: 'Increase Savings Rate',
                  detail:
                    'Your savings rate is under 10%. Aim for 20% by setting a monthly Auto-Save and capping non-essential spending.'
                });
              }

              const top = cats?.[0];
              if (top && top.total > expenses * 0.35) {
                suggestions.push({
                  title: `Optimize ${top.category}`,
                  detail:
                    `This category dominates your spend. Set a weekly cap and use cashbacks/coupons. Consider shifting 10% from ${top.category} to savings.`
                });
              }

              if (savings > income * 0.25) {
                suggestions.push({
                  title: 'Deploy Idle Savings',
                  detail:
                    'Healthy surplus detected. Consider deploying into low-cost index funds or short-term liquid funds aligned to your risk tolerance.'
                });
              }

              suggestions.push({
                title: 'Smart Budget',
                detail:
                  'Try a 50/30/20 allocation (Needs/Wants/Savings). Adjust to 55/25/20 if fixed costs are high.'
              });

              res.json({
                income,
                expenses,
                savings,
                suggestions
              });
            }
          );
        }
      );
    }
  );
});

module.exports = router;


