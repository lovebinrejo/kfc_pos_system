import axios from 'axios';
import { useCustomerAuthStore } from '@/stores/customerAuthStore';

export const customerApi = axios.create({
  baseURL: '/api',
});

customerApi.interceptors.request.use((config) => {
  const token = useCustomerAuthStore.getState().accessToken;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

customerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      useCustomerAuthStore.getState().clearSession();
    }
    return Promise.reject(error);
  },
);
