import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const ASSET_BASE_URL = import.meta.env.VITE_ASSET_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      (error.code === 'ERR_NETWORK'
        ? 'Tidak dapat terhubung ke server backend. Pastikan server Express berjalan.'
        : 'Terjadi kesalahan saat memproses permintaan.');
    return Promise.reject({
      ...error,
      friendlyMessage: message,
      status: error?.response?.status,
    });
  }
);

export function resolveAssetUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/')) return `${ASSET_BASE_URL}${path}`;
  return `${ASSET_BASE_URL}/${path}`;
}

export default api;

