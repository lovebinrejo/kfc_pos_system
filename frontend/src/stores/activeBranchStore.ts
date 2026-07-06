import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ActiveBranchState {
  activeBranchId: string | null;
  setActiveBranch: (branchId: string) => void;
}

export const useActiveBranchStore = create<ActiveBranchState>()(
  persist(
    (set) => ({
      activeBranchId: null,
      setActiveBranch: (branchId) => set({ activeBranchId: branchId }),
    }),
    { name: 'kfc-pos-active-branch' },
  ),
);
