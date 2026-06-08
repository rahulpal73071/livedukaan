import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = localStorage.getItem('refresh_token');
        if (refresh) {
          const { data } = await axios.post(`${API_URL}/api/auth/token/refresh/`, { refresh });
          localStorage.setItem('access_token', data.access);
          original.headers.Authorization = `Bearer ${data.access}`;
          return api(original);
        }
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authApi = {
  login: (data: {username: string; password: string}) => api.post('/auth/login/', data),
  register: (data: object) => api.post('/auth/register/', data),
  logout: (refresh: string) => api.post('/auth/logout/', { refresh }),
  me: () => api.get('/auth/me/'),
  changePassword: (data: object) => api.post('/auth/change-password/', data),
  getUsers: (params?: object) => api.get('/auth/users/', { params }),
  getPendingUsers: () => api.get('/auth/users/pending/'),
  approveUser: (id: string) => api.patch(`/auth/users/${id}/approve/`),
  rejectUser: (id: string) => api.patch(`/auth/users/${id}/reject/`),
  promoteUser: (id: string, farm_id: string) => api.patch(`/auth/users/${id}/promote/`, { farm_id }),
};

// Farms
export const farmsApi = {
  list: (params?: object) => api.get('/farms/', { params }),
  get: (id: string) => api.get(`/farms/${id}/`),
  create: (data: object) => api.post('/farms/', data),
  update: (id: string, data: object) => api.patch(`/farms/${id}/`, data),
  delete: (id: string) => api.delete(`/farms/${id}/`),
  toggleSales: (id: string) => api.patch(`/farms/${id}/toggle_sales/`),
};

// Products
export const productsApi = {
  list: (params?: object) => api.get('/products/', { params }),
  get: (id: string) => api.get(`/products/${id}/`),
  create: (data: FormData) => api.post('/products/', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: string, data: FormData | object) => api.patch(`/products/${id}/`, data),
  delete: (id: string) => api.delete(`/products/${id}/`),
  restock: (id: string, data: object) => api.post(`/products/${id}/restock/`, data),
  inventoryLogs: (id: string) => api.get(`/products/${id}/inventory_logs/`),
  categories: () => api.get('/products/categories/'),
};

// Buyers
export const buyersApi = {
  list: (params?: object) => api.get('/buyers/', { params }),
  get: (id: string) => api.get(`/buyers/${id}/`),
  create: (data: object) => api.post('/buyers/', data),
  update: (id: string, data: object) => api.patch(`/buyers/${id}/`, data),
  searchPhone: (phone: string) => api.get('/buyers/search_phone/', { params: { phone } }),
};

// Orders
export const ordersApi = {
  list: (params?: object) => api.get('/orders/', { params }),
  get: (id: string) => api.get(`/orders/${id}/`),
  create: (data: object) => api.post('/orders/', data),
  confirm: (id: string) => api.patch(`/orders/${id}/confirm/`),
  cancel: (id: string) => api.patch(`/orders/${id}/cancel/`),
  complete: (id: string) => api.patch(`/orders/${id}/complete/`),
};

// Deliveries
export const deliveriesApi = {
  list: (params?: object) => api.get('/deliveries/', { params }),
  get: (id: string) => api.get(`/deliveries/${id}/`),
  create: (data: object) => api.post('/deliveries/', data),
  updateStatus: (id: string, data: object) => api.patch(`/deliveries/${id}/update_status/`, data),
};

// Payments
export const paymentsApi = {
  list: (params?: object) => api.get('/payments/', { params }),
  create: (data: object) => api.post('/payments/', data),
};

// Core
export const coreApi = {
  notifications: () => api.get('/notifications/'),
  unreadCount: () => api.get('/notifications/unread_count/'),
  markRead: (id: string) => api.patch(`/notifications/${id}/mark_read/`),
  markAllRead: () => api.patch('/notifications/read_all/'),
  adminDashboard: () => api.get('/dashboard/admin/'),
  managerDashboard: () => api.get('/dashboard/manager/'),
  analytics: () => api.get('/analytics/'),
  settings: () => api.get('/settings/'),
  updateSetting: (key: string, value: string) => api.patch('/settings/', { key, value }),
  auditLogs: (params?: object) => api.get('/audit-logs/', { params }),
};
