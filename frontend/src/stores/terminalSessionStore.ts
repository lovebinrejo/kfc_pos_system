import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface TerminalSessionState {
  terminalId: string | null;
  shiftId: string | null;
  setTerminal: (terminalId: string) => void;
  setShift: (shiftId: string) => void;
  clearShift: () => void;
}

export const useTerminalSessionStore = create<TerminalSessionState>()(
  persist(
    (set) => ({
      terminalId: null,
      shiftId: null,
      setTerminal: (terminalId) => set({ terminalId }),
      setShift: (shiftId) => set({ shiftId }),
      clearShift: () => set({ shiftId: null }),
    }),
    { name: 'kfc-pos-terminal-session' },
  ),
);
