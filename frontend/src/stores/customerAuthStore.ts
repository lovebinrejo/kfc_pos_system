import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
}

interface CustomerAuthState {
  accessToken: string | null;
  customer: CustomerSummary | null;
  setSession: (accessToken: string, customer: CustomerSummary) => void;
  clearSession: () => void;
}

export const useCustomerAuthStore = create<CustomerAuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      customer: null,
      setSession: (accessToken, customer) => set({ accessToken, customer }),
      clearSession: () => set({ accessToken: null, customer: null }),
    }),
    { name: 'kfc-pos-customer-session' },
  ),
);
