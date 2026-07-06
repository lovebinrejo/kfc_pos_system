import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { api } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { useActiveBranchStore } from '@/stores/activeBranchStore';

interface BranchOption {
  id: string;
  name: string;
  code: string;
}

export function BranchSwitcher() {
  const queryClient = useQueryClient();
  const homeBranchId = useAuthStore((s) => s.user?.branchId);
  const { activeBranchId, setActiveBranch } = useActiveBranchStore();

  const { data: branches } = useQuery({
    queryKey: ['branches', 'mine'],
    queryFn: async () => (await api.get<BranchOption[]>('/branches/mine')).data,
  });

  if (!branches || branches.length <= 1) return null;

  const currentId = activeBranchId ?? homeBranchId ?? '';

  return (
    <div className="flex items-center gap-2">
      <Building2 className="h-4 w-4 text-muted-foreground" />
      <select
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        value={currentId}
        onChange={(e) => {
          setActiveBranch(e.target.value);
          queryClient.invalidateQueries();
        }}
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} ({b.code})
          </option>
        ))}
      </select>
    </div>
  );
}
