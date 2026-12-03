import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 120000,
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('causalhealth_token') || localStorage.getItem('causalhealth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('causalhealth_token');
      localStorage.removeItem('causalhealth_token');
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (err, fallback = 'An unexpected error occurred.') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
