// Theme toggle (dark default)
(function themeInit() {
  const html = document.documentElement;
  const saved = localStorage.getItem('theme');
  if (saved) html.setAttribute('data-theme', saved);
  const btn = document.getElementById('themeBtn');
  if (btn) {
    btn.addEventListener('click', () => {
      const cur = html.getAttribute('data-theme') || 'dark';
      const next = cur === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }
})();

// Auth check and nav update
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const token = localStorage.getItem('authToken');
    if (token) {
      await authAPI.getCurrentUser();
      // if needed, we can swap CTAs to profile/logout
    }
  } catch {
    // not logged in
  }
});

// Password show/hide
document.addEventListener('click', (e) => {
  if (e.target.closest('.pw-toggle')) {
    const targetId = e.target.closest('.pw-toggle').getAttribute('data-target');
    const input = document.getElementById(targetId);
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
  }
});

// Password strength (very simple)
document.addEventListener('input', (e) => {
  if (e.target.id === 'password') {
    const v = e.target.value || '';
    const meter = document.getElementById('pwStrength');
    if (!meter) return;
    let score = 0;
    if (v.length >= 6) score++;
    if (/[A-Z]/.test(v)) score++;
    if (/[0-9]/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    const pct = Math.min(100, score * 25);
    meter.style.width = pct + '%';
    meter.style.background = pct >= 75 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#ef4444';
  }
});

// Login
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  if (!form) return;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const btn = form.querySelector('button[type="submit"]');
    try {
      btn.disabled = true; btn.textContent = 'Signing in...';
      await authAPI.login(email, password);
      window.location.href = 'dashboard.html';
    } catch (e) {
      alert(e.message || 'Login failed');
    } finally {
      btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
    }
  });
});

// Google mock
document.addEventListener('DOMContentLoaded', () => {
  const g = document.querySelectorAll('.btn-google');
  g.forEach(b => b.addEventListener('click', async () => {
    try {
      await authAPI.google('demo@finease.in', 'Demo User');
      window.location.href = 'dashboard.html';
    } catch (e) {
      alert('Google login failed');
    }
  }));
});

// Signup
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('signupForm');
  if (!form) return;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirm = document.getElementById('confirmPassword').value;
    if (password !== confirm) return alert('Passwords do not match');
    const btn = form.querySelector('button[type="submit"]');
    try {
      btn.disabled = true; btn.textContent = 'Creating...';
      await authAPI.register({ email, password, fullName });
      window.location.href = 'dashboard.html';
    } catch (e) {
      alert(e.message || 'Sign up failed');
    } finally {
      btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
    }
  });
});

// Expenses list refresh
async function refreshExpenses() {
  const list = document.getElementById('expenseList');
  const empty = document.getElementById('expenseEmpty');
  if (!list) return;
  try {
    const { expenses } = await expensesAPI.getAll();
    list.innerHTML = '';
    if (!expenses.length) { empty.style.display = 'block'; return; }
    empty.style.display = 'none';
    expenses.forEach(e => {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center;">' +
        '<div><div style="font-weight:800">'+ (e.category || '-') +'</div><div class="muted">'+ (e.date || '') +'</div></div>' +
        '<div style="display:flex; gap:8px; align-items:center;"><div style="font-weight:800; color:#f87171">'+ formatINR(e.amount) +'</div>' +
        '<button class="btn-outline" data-id="'+ e.id +'"><i class="fa-solid fa-trash"></i></button></div></div>';
      list.appendChild(el);
    });
    list.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('button[data-id]');
      if (!btn) return;
      if (!confirm('Delete this expense?')) return;
      await expensesAPI.delete(btn.getAttribute('data-id'));
      refreshExpenses();
    });
  } catch {
    empty.style.display = 'block';
  }
}

// Add expense form wiring
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('addExpenseForm');
  if (!form) return;
  // default date
  const d = document.getElementById('date');
  if (d && !d.value) d.value = new Date().toISOString().split('T')[0];
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const payload = {
      category: document.getElementById('category').value,
      amount: parseFloat(document.getElementById('amount').value || '0'),
      description: document.getElementById('description').value || null,
      date: document.getElementById('date').value
    };
    try {
      await expensesAPI.create(payload);
      form.reset();
      if (d && !d.value) d.value = new Date().toISOString().split('T')[0];
      refreshExpenses();
    } catch (e) {
      alert(e.message || 'Failed to add expense');
    }
  });
});

// Goals list refresh
async function refreshGoals() {
  const grid = document.getElementById('goalsGrid');
  const empty = document.getElementById('goalsEmpty');
  if (!grid) return;
  try {
    const { goals } = await goalsAPI.getAll();
    grid.innerHTML = '';
    if (!goals.length) { empty.style.display = 'block'; return; }
    empty.style.display = 'none';
    goals.forEach(g => {
      const pct = Math.min(100, Math.round(((g.currentAmount || 0) / (g.targetAmount || 1)) * 100));
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
        '<div style="font-weight:800">'+ g.name +'</div><div class="muted">'+ (g.targetDate || '') +'</div></div>' +
        '<div class="muted" style="margin-bottom:8px;">'+ formatINR(g.currentAmount) +' / '+ formatINR(g.targetAmount) +' • '+ pct +'%</div>' +
        '<div style="height:10px; background: rgba(125,211,252,0.12); border-radius:10px; overflow:hidden;"><div style="height:100%; width:'+ pct +'%; background: linear-gradient(90deg, #7dd3fc, #34d399);"></div></div>';
      grid.appendChild(el);
    });
  } catch {
    empty.style.display = 'block';
  }
}

// Income list refresh
async function refreshIncome() {
  const list = document.getElementById('incomeList');
  const empty = document.getElementById('incomeEmpty');
  if (!list) return;
  try {
    const { income } = await incomeAPI.getAll();
    list.innerHTML = '';
    if (!income.length) { empty.style.display = 'block'; return; }
    empty.style.display = 'none';
    income.forEach(i => {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center;">' +
        '<div><div style="font-weight:800">'+ (i.category || '-') +'</div><div class="muted">'+ (i.date || '') +'</div></div>' +
        '<div style="display:flex; gap:8px; align-items:center;"><div style="font-weight:800; color:#34d399">'+ formatINR(i.amount) +'</div>' +
        '<button class="btn-outline" data-id="'+ i.id +'"><i class="fa-solid fa-trash"></i></button></div></div>';
      list.appendChild(el);
    });
    list.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('button[data-id]');
      if (!btn) return;
      if (!confirm('Delete this income entry?')) return;
      await incomeAPI.delete(btn.getAttribute('data-id'));
      refreshIncome();
    });
  } catch {
    empty.style.display = 'block';
  }
}

// Add income form wiring
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('addIncomeForm');
  if (!form) return;
  const d = document.getElementById('incomeDate');
  if (d && !d.value) d.value = new Date().toISOString().split('T')[0];
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const payload = {
      category: document.getElementById('incomeSource').value,
      amount: parseFloat(document.getElementById('incomeAmount').value || '0'),
      description: document.getElementById('incomeDescription').value || null,
      date: document.getElementById('incomeDate').value
    };
    try {
      await incomeAPI.create(payload);
      form.reset();
      if (d && !d.value) d.value = new Date().toISOString().split('T')[0];
      refreshIncome();
    } catch (e) {
      alert(e.message || 'Failed to add income');
    }
  });
});


