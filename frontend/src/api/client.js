import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    localStorage.setItem('shr-token', token);
  } else {
    delete api.defaults.headers.common.Authorization;
    localStorage.removeItem('shr-token');
  }
};

// Read the token from storage on every request, so a tab never keeps using a token that another tab removed (logout)
// or replaced (a different login). localStorage is shared by all tabs of the site.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('shr-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  else delete config.headers.Authorization;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !['/auth/login', '/auth/register'].includes(error.config?.url)) {
      setAuthToken(null);
      localStorage.removeItem('shr-user');
      if (window.location.pathname !== '/login') {
        window.dispatchEvent(new Event('arogya:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
