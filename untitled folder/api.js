const API_BASE_URL = (typeof window !== 'undefined' && window.location && window.location.origin) ? `${window.location.origin}/api` : 'http://localhost:3000/api';

const getAuthToken = () => localStorage.getItem('authToken');
const setAuthToken = (t) => localStorage.setItem('authToken', t);
const removeAuthToken = () => localStorage.removeItem('authToken');

async function apiRequest(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getAuthToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const authAPI = {
  register: async (payload) => {
    const data = await apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    if (data.token) setAuthToken(data.token);
    return data;
  },
  login: async (email, password) => {
    const data = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (data.token) setAuthToken(data.token);
    return data;
  },
  google: async (email, name) => {
    const data = await apiRequest('/auth/google', { method: 'POST', body: JSON.stringify({ email, name }) });
    if (data.token) setAuthToken(data.token);
    return data;
  },
  getCurrentUser: async () => apiRequest('/auth/me'),
  logout: () => { removeAuthToken(); window.location.href = 'index.html'; }
};

const expensesAPI = {
  getAll: async (filters = {}) => {
    const qs = new URLSearchParams(filters).toString();
    return apiRequest(`/expenses${qs ? `?${qs}` : ''}`);
  },
  create: async (payload) => apiRequest('/expenses', { method: 'POST', body: JSON.stringify(payload) }),
  delete: async (id) => apiRequest(`/expenses/${id}`, { method: 'DELETE' })
};

const incomeAPI = {
  getAll: async (filters = {}) => {
    const qs = new URLSearchParams(filters).toString();
    return apiRequest(`/income${qs ? `?${qs}` : ''}`);
  },
  create: async (payload) => apiRequest('/income', { method: 'POST', body: JSON.stringify(payload) }),
  delete: async (id) => apiRequest(`/income/${id}`, { method: 'DELETE' })
};

const goalsAPI = {
  getAll: async () => apiRequest('/goals'),
  create: async (payload) => apiRequest('/goals', { method: 'POST', body: JSON.stringify(payload) })
};

const dashboardAPI = {
  getSummary: async () => apiRequest('/dashboard/summary'),
  getMonthlyStats: async (months = 6) => apiRequest(`/dashboard/monthly-stats?months=${months}`)
};

const insightsAPI = {
  getCategoryBreakdown: async () => apiRequest('/insights/category-breakdown'),
  getSpendingTrends: async (months = 6) => apiRequest(`/insights/spending-trends?months=${months}`)
};

const profileAPI = {
  update: async (payload) => apiRequest('/profile', { method: 'PUT', body: JSON.stringify(payload) })
};

const aiAPI = {
  getRecommendations: async () => apiRequest('/ai/recommendations')
};

function formatINR(value) {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0);
  } catch {
    return `₹${Number(value || 0).toFixed(2)}`;
  }
}

if (typeof module !== 'undefined') {
  module.exports = { authAPI, expensesAPI, incomeAPI, goalsAPI, dashboardAPI, insightsAPI, profileAPI, aiAPI, formatINR, getAuthToken, setAuthToken, removeAuthToken };
}


