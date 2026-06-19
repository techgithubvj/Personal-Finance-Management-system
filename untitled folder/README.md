# FinEase (INR, Dark Theme, AI Recommendations)

Modern personal finance app for India with INR currency, dark mode, clean UI, and AI-driven recommendations.

## What’s new
- Dark theme by default with a theme toggle
- INR-first formatting across UI
- No prefilled demo data (clean state on fresh account)
- Improved Login/Signup UX (show/hide password, strength meter)
- AI-driven Recommendations (savings, investments, optimization) via `/api/ai/recommendations`

## Tech
- Frontend: HTML, CSS, Vanilla JS, Chart.js, Font Awesome
- Backend: Node.js, Express, SQLite, JWT, bcrypt, express-validator

## Setup
1. Install deps:
   ```bash
   npm install
   ```
2. Add `.env` (optional):
   ```
   PORT=3000
   JWT_SECRET=change_me
   NODE_ENV=development
   ```
3. Run:
   ```bash
   npm run dev
   # or
   npm start
   ```
4. Open `http://localhost:3000`

## API Overview
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/google`
- Expenses: `GET /api/expenses`, `POST /api/expenses`, `DELETE /api/expenses/:id`, `GET /api/expenses/stats/summary`
- Income: `POST /api/income`
- Goals: `GET /api/goals`, `POST /api/goals`
- Dashboard: `GET /api/dashboard/summary`, `GET /api/dashboard/monthly-stats?months=6`
- Insights: `GET /api/insights/category-breakdown`, `GET /api/insights/spending-trends?months=6`
- Profile: `PUT /api/profile`
- AI: `GET /api/ai/recommendations`

## Notes
- DB defaults to INR currency and has no seed/demo transactions.
- Use the theme toggle to switch between dark and light.


