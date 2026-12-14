import { api } from './api';
import type { LoginCredentials, RegisterData, TokenResponse, User } from '../types/auth';

export const authService = {
  async login(credentials: LoginCredentials): Promise<TokenResponse> {
    const res = await api.post<TokenResponse>('/auth/login', credentials);
    if (res.data.access_token) {
      localStorage.setItem('hs_access_token', res.data.access_token);
      localStorage.setItem('hs_refresh_token', res.data.refresh_token);
    }
    return res.data;
  },

  async register(data: RegisterData): Promise<TokenResponse> {
    const res = await api.post<TokenResponse>('/auth/register', data);
    if (res.data.access_token) {
      localStorage.setItem('hs_access_token', res.data.access_token);
      localStorage.setItem('hs_refresh_token', res.data.refresh_token);
    }
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await api.get<User>('/auth/me');
    return res.data;
  },

  logout(): void {
    localStorage.removeItem('hs_access_token');
    localStorage.removeItem('hs_refresh_token');
  },

  getToken(): string | null {
    return localStorage.getItem('hs_access_token');
  },
};
