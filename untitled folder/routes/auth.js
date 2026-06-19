const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { db } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_jwt_key_change_this_in_production';

// Create JWT Token
const generateToken = (userId) => jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });

// ✅ REGISTER USER
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('fullName').trim().notEmpty()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { email, password, fullName, phone, dateOfBirth } = req.body;

      db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (user) return res.status(400).json({ error: 'User already exists with this email' });

        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
          'INSERT INTO users (email, password, fullName, phone, dateOfBirth) VALUES (?, ?, ?, ?, ?)',
          [email, hashedPassword, fullName, phone || null, dateOfBirth || null],
          function (err) {
            if (err) return res.status(500).json({ error: 'Error creating user' });

            const token = generateToken(this.lastID);
            res.status(201).json({
              message: 'User registered successfully',
              token,
              user: { id: this.lastID, email, fullName, phone, dateOfBirth }
            });
          }
        );
      });
    } catch (error) {
      res.status(500).json({ error: 'Server error during registration' });
    }
  }
);

// ✅ LOGIN USER
router.post(
  '/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!user) return res.status(401).json({ error: 'Invalid email or password' });

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(401).json({ error: 'Invalid email or password' });

      const token = generateToken(user.id);
      delete user.password;

      res.json({ message: 'Login successful', token, user });
    });
  }
);

// ✅ GET CURRENT USER
router.get('/me', authenticateToken, (req, res) => {
  db.get(
    'SELECT id, email, fullName, phone, dateOfBirth, currency, dateFormat, createdAt FROM users WHERE id = ?',
    [req.user.userId],
    (err, user) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!user) return res.status(404).json({ error: 'User not found' });

      res.json({ user });
    }
  );
});

// ✅ MOCK GOOGLE LOGIN
router.post('/google', (req, res) => {
  const { email, name } = req.body;
  if (!email || !name) return res.status(400).json({ error: 'Email and name required' });

  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error' });

    if (user) {
      const token = generateToken(user.id);
      delete user.password;
      return res.json({ message: 'Login successful', token, user });
    }

    db.run(
      'INSERT INTO users (email, password, fullName) VALUES (?, ?, ?)',
      [email, 'google_oauth', name],
      function (err) {
        if (err) return res.status(500).json({ error: 'Error creating user' });

        const token = generateToken(this.lastID);
        res.status(201).json({
          message: 'User registered successfully',
          token,
          user: { id: this.lastID, email, fullName: name }
        });
      }
    );
  });
});

module.exports = router;
