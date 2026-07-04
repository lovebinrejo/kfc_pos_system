import { create } from 'zustand';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  role: string;
  permissions: string[];
  branchId: string;
}

interface AuthState {
  accessToken: string | null;
  user: StaffUser | null;
  status: 'idle' | 'authenticated' | 'unauthenticated';
  setSession: (accessToken: string, user: StaffUser) => void;
  clearSession: () => void;
  hasPermission: (permission: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  status: 'idle',
  setSession: (accessToken, user) => set({ accessToken, user, status: 'authenticated' }),
  clearSession: () => set({ accessToken: null, user: null, status: 'unauthenticated' }),
  hasPermission: (permission) => get().user?.permissions.includes(permission) ?? false,
}));
