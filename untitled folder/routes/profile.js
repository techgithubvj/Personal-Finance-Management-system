const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../database/init');

const router = express.Router();
router.use(authenticateToken);

router.get('/', (req, res) => {
  const userId = req.user.userId;
  db.get(
    'SELECT id, email, fullName, phone, dateOfBirth, currency, dateFormat, emailNotifications, budgetAlerts, twoFactorAuth, loginNotifications, createdAt FROM users WHERE id = ?',
    [userId],
    (err, user) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user });
    }
  );
});

router.put(
  '/',
  [
    body('fullName').optional().trim().notEmpty(),
    body('email').optional().isEmail().normalizeEmail(),
    body('currency').optional().isIn(['INR']),
    body('dateFormat').optional().isIn(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'])
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = req.user.userId;
    const updatable = [
      'fullName',
      'email',
      'phone',
      'dateOfBirth',
      'currency',
      'dateFormat',
      'emailNotifications',
      'budgetAlerts',
      'twoFactorAuth',
      'loginNotifications'
    ];
    const fields = [];
    const values = [];
    updatable.forEach(k => {
      if (req.body[k] !== undefined) {
        fields.push(`${k} = ?`);
        values.push(
          ['emailNotifications', 'budgetAlerts', 'twoFactorAuth', 'loginNotifications'].includes(k)
            ? req.body[k]
              ? 1
              : 0
            : req.body[k]
        );
      }
    });
    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
    fields.push('updatedAt = CURRENT_TIMESTAMP');
    values.push(userId);
    db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values, function (err) {
      if (err) return res.status(500).json({ error: 'Error updating profile' });
      db.get(
        'SELECT id, email, fullName, phone, dateOfBirth, currency, dateFormat, emailNotifications, budgetAlerts, twoFactorAuth, loginNotifications, createdAt FROM users WHERE id = ?',
        [userId],
        (gErr, user) => {
          if (gErr) return res.status(500).json({ error: 'Error fetching updated profile' });
          res.json({ message: 'Updated', user });
        }
      );
    });
  }
);

module.exports = router;


