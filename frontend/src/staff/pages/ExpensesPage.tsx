import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createExpenseCategorySchema,
  createExpenseSchema,
  type CreateExpenseCategoryInput,
  type CreateExpenseInput,
} from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useTerminalSessionStore } from '@/stores/terminalSessionStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ExpenseCategory {
  id: string;
  name: string;
}

interface ExpenseRow {
  id: string;
  amount: string;
  vendor: string | null;
  description: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  category: { name: string };
  cashMovement: { id: string } | null;
  createdBy: { name: string; employeeCode: string };
  approvedBy: { name: string; employeeCode: string } | null;
}

export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const shiftId = useTerminalSessionStore((s) => s.shiftId);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [paidFromTill, setPaidFromTill] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await api.get<ExpenseCategory[]>('/expense-categories')).data,
  });
  const { data: expenses, isLoading } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => (await api.get<ExpenseRow[]>('/expenses')).data,
  });

  const categoryForm = useForm<CreateExpenseCategoryInput>({ resolver: zodResolver(createExpenseCategorySchema) });
  const createCategory = useMutation({
    mutationFn: (values: CreateExpenseCategoryInput) => api.post('/expense-categories', values),
    onSuccess: () => {
      toast.success('Category created');
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
      categoryForm.reset();
      setShowCategoryForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create category')),
  });

  const expenseForm = useForm<CreateExpenseInput>({
    resolver: zodResolver(createExpenseSchema),
    defaultValues: { categoryId: '', amount: 0, vendor: '', description: '', paidFromTill: false },
  });

  const createExpense = useMutation({
    mutationFn: (values: CreateExpenseInput) =>
      api.post('/expenses', { ...values, paidFromTill, shiftId: paidFromTill ? shiftId ?? undefined : undefined }),
    onSuccess: () => {
      toast.success('Expense recorded');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      expenseForm.reset({ categoryId: '', amount: 0, vendor: '', description: '', paidFromTill: false });
      setPaidFromTill(false);
      setShowExpenseForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not record expense')),
  });

  const approveExpense = useMutation({
    mutationFn: (id: string) => api.post(`/expenses/${id}/approve`),
    onSuccess: () => {
      toast.success('Expense approved — journal entry posted');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not approve expense')),
  });

  const rejectExpense = useMutation({
    mutationFn: (id: string) => api.post(`/expenses/${id}/reject`, { reason: 'Rejected by manager' }),
    onSuccess: () => {
      toast.success('Expense rejected');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not reject expense')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Expenses</h2>
        <p className="text-muted-foreground">Record and approve branch expenses — approving one auto-posts a balanced journal entry.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Categories</CardTitle>
          <Button size="sm" onClick={() => setShowCategoryForm((v) => !v)}>
            {showCategoryForm ? 'Cancel' : 'Add category'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showCategoryForm && (
            <form onSubmit={categoryForm.handleSubmit((values) => createCategory.mutate(values))} className="flex items-end gap-3">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input {...categoryForm.register('name')} />
              </div>
              <Button type="submit">Create</Button>
            </form>
          )}
          <div className="flex flex-wrap gap-2">
            {categories?.map((c) => (
              <span key={c.id} className="rounded-full bg-muted px-3 py-1 text-xs">
                {c.name}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Expenses</CardTitle>
          <Button size="sm" onClick={() => setShowExpenseForm((v) => !v)}>
            {showExpenseForm ? 'Cancel' : 'Record expense'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showExpenseForm && (
            <form
              onSubmit={expenseForm.handleSubmit((values) => createExpense.mutate(values))}
              className="space-y-3 rounded-md border border-border p-3"
            >
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm"
                  {...expenseForm.register('categoryId')}
                >
                  <option value="">Select a category...</option>
                  {categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3">
                <div className="space-y-1.5">
                  <Label>Amount</Label>
                  <Input type="number" step="0.01" className="w-32" {...expenseForm.register('amount', { valueAsNumber: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Vendor</Label>
                  <Input {...expenseForm.register('vendor')} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input {...expenseForm.register('description')} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={paidFromTill}
                  onChange={(e) => setPaidFromTill(e.target.checked)}
                  disabled={!shiftId}
                />
                Paid from the till (current shift){!shiftId && ' — open a shift at Cash Desk first'}
              </label>
              <Button type="submit" disabled={createExpense.isPending}>
                Record expense
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Category</th>
                    <th className="py-2 pr-4 font-medium">Vendor</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Source</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses?.map((e) => (
                    <tr key={e.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{new Date(e.createdAt).toLocaleString()}</td>
                      <td className="py-2 pr-4">{e.category.name}</td>
                      <td className="py-2 pr-4">{e.vendor ?? '—'}</td>
                      <td className="py-2 pr-4">${Number(e.amount).toFixed(2)}</td>
                      <td className="py-2 pr-4">{e.cashMovement ? 'Till' : 'Accounts payable'}</td>
                      <td className="py-2 pr-4 uppercase">{e.status}</td>
                      <td className="py-2 pr-4">
                        {e.status === 'PENDING' && (
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => approveExpense.mutate(e.id)} disabled={approveExpense.isPending}>
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => rejectExpense.mutate(e.id)}
                              disabled={rejectExpense.isPending}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
