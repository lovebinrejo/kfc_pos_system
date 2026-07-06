import { prisma } from '../../common/prisma';

interface DateRange {
  from?: string;
  to?: string;
}

function dateFilter({ from, to }: DateRange) {
  return { gte: from ? new Date(from) : undefined, lte: to ? new Date(to) : undefined };
}

export async function getSalesReport(branchId: string, range: DateRange) {
  const invoices = await prisma.invoice.findMany({
    where: { status: { not: 'CANCELLED' }, order: { branchId }, issuedAt: dateFilter(range) },
    include: { order: { select: { type: true } }, taxLines: true, payments: { where: { status: 'SUCCESS' } } },
    orderBy: { issuedAt: 'asc' },
  });

  const byDay = new Map<string, { date: string; orders: number; subtotal: number; discountTotal: number; taxTotal: number; grandTotal: number }>();
  const byOrderType = new Map<string, { type: string; orders: number; grandTotal: number }>();
  const byPaymentMethod = new Map<string, { method: string; amount: number }>();
  const totals = { orders: 0, subtotal: 0, discountTotal: 0, taxTotal: 0, grandTotal: 0 };

  for (const inv of invoices) {
    const day = inv.issuedAt.toISOString().slice(0, 10);
    const taxTotal = inv.taxLines.reduce((s, t) => s + t.taxAmount.toNumber(), 0);
    const subtotal = inv.subtotal.toNumber();
    const discountTotal = inv.discountTotal.toNumber();
    const grandTotal = inv.grandTotal.toNumber();

    const dayRow = byDay.get(day) ?? { date: day, orders: 0, subtotal: 0, discountTotal: 0, taxTotal: 0, grandTotal: 0 };
    dayRow.orders += 1;
    dayRow.subtotal += subtotal;
    dayRow.discountTotal += discountTotal;
    dayRow.taxTotal += taxTotal;
    dayRow.grandTotal += grandTotal;
    byDay.set(day, dayRow);

    const typeRow = byOrderType.get(inv.order.type) ?? { type: inv.order.type, orders: 0, grandTotal: 0 };
    typeRow.orders += 1;
    typeRow.grandTotal += grandTotal;
    byOrderType.set(inv.order.type, typeRow);

    for (const p of inv.payments) {
      const pRow = byPaymentMethod.get(p.method) ?? { method: p.method, amount: 0 };
      pRow.amount += p.amount.toNumber();
      byPaymentMethod.set(p.method, pRow);
    }

    totals.orders += 1;
    totals.subtotal += subtotal;
    totals.discountTotal += discountTotal;
    totals.taxTotal += taxTotal;
    totals.grandTotal += grandTotal;
  }

  return {
    totals,
    byDay: [...byDay.values()],
    byOrderType: [...byOrderType.values()],
    byPaymentMethod: [...byPaymentMethod.values()],
  };
}

export async function getTaxReport(branchId: string, range: DateRange) {
  const taxLines = await prisma.invoiceTaxLine.findMany({
    where: { invoice: { order: { branchId }, status: { not: 'CANCELLED' }, issuedAt: dateFilter(range) } },
  });

  const byTax = new Map<string, { taxName: string; ratePercent: number; taxableAmount: number; taxAmount: number }>();
  for (const line of taxLines) {
    const row = byTax.get(line.taxName) ?? { taxName: line.taxName, ratePercent: line.ratePercent.toNumber(), taxableAmount: 0, taxAmount: 0 };
    row.taxableAmount += line.taxableAmount.toNumber();
    row.taxAmount += line.taxAmount.toNumber();
    byTax.set(line.taxName, row);
  }

  const rows = [...byTax.values()];
  const totals = rows.reduce((acc, r) => ({ taxableAmount: acc.taxableAmount + r.taxableAmount, taxAmount: acc.taxAmount + r.taxAmount }), {
    taxableAmount: 0,
    taxAmount: 0,
  });

  return { byTax: rows, totals };
}

export async function getInventoryValuationReport(branchId: string) {
  const ingredients = await prisma.ingredient.findMany({ where: { branchId, isActive: true }, orderBy: { name: 'asc' } });

  const items = ingredients.map((i) => {
    const currentStock = i.currentStock.toNumber();
    const unitCost = i.unitCost.toNumber();
    return {
      id: i.id,
      name: i.name,
      unit: i.unit,
      currentStock,
      unitCost,
      value: currentStock * unitCost,
      reorderLevel: i.reorderLevel.toNumber(),
      isLowStock: i.currentStock.lte(i.reorderLevel),
    };
  });

  return {
    items,
    totalValue: items.reduce((s, i) => s + i.value, 0),
    lowStockCount: items.filter((i) => i.isLowStock).length,
  };
}

export async function getPurchasesReport(branchId: string, range: DateRange) {
  const orders = await prisma.purchaseOrder.findMany({
    where: { branchId, createdAt: dateFilter(range) },
    include: { supplier: { select: { name: true } }, items: true },
    orderBy: { createdAt: 'desc' },
  });

  const bySupplier = new Map<string, { supplier: string; orders: number; total: number }>();
  const byStatus = new Map<string, number>();
  let grandTotal = 0;

  for (const po of orders) {
    const poTotal = po.items.reduce((s, item) => s + item.quantity.toNumber() * item.unitCost.toNumber(), 0);
    grandTotal += poTotal;

    const row = bySupplier.get(po.supplier.name) ?? { supplier: po.supplier.name, orders: 0, total: 0 };
    row.orders += 1;
    row.total += poTotal;
    bySupplier.set(po.supplier.name, row);

    byStatus.set(po.status, (byStatus.get(po.status) ?? 0) + 1);
  }

  return {
    totalOrders: orders.length,
    grandTotal,
    bySupplier: [...bySupplier.values()],
    byStatus: [...byStatus.entries()].map(([status, count]) => ({ status, count })),
  };
}

export async function getStockAuditVarianceReport(branchId: string, range: DateRange) {
  const audits = await prisma.stockAudit.findMany({
    where: { branchId, status: 'COMPLETED', completedAt: dateFilter(range) },
    include: { items: { include: { ingredient: { select: { name: true, unit: true, unitCost: true } } } }, startedBy: { select: { name: true } } },
    orderBy: { completedAt: 'desc' },
  });

  const rows = audits.map((audit) => {
    const items = audit.items
      .filter((item) => item.varianceQuantity !== null)
      .map((item) => {
        const varianceQuantity = item.varianceQuantity!.toNumber();
        const varianceValue = varianceQuantity * item.ingredient.unitCost.toNumber();
        return {
          ingredientName: item.ingredient.name,
          unit: item.ingredient.unit,
          systemQuantity: item.systemQuantity.toNumber(),
          countedQuantity: item.countedQuantity?.toNumber() ?? null,
          varianceQuantity,
          varianceValue,
        };
      });
    return {
      id: audit.id,
      startedBy: audit.startedBy.name,
      startedAt: audit.startedAt,
      completedAt: audit.completedAt,
      items,
      netVarianceValue: items.reduce((s, i) => s + i.varianceValue, 0),
    };
  });

  return { audits: rows, totalVarianceValue: rows.reduce((s, a) => s + a.netVarianceValue, 0) };
}

// Gift cards aren't branch-scoped (a single card can be spent at any branch), so this is a global liability figure.
export async function getGiftCardLiabilityReport() {
  const cards = await prisma.giftCard.findMany({ where: { status: 'ACTIVE' }, orderBy: { issuedAt: 'desc' } });
  const now = Date.now();
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

  const cardRows = cards.map((c) => ({
    code: c.code,
    currentBalance: c.currentBalance.toNumber(),
    initialBalance: c.initialBalance.toNumber(),
    expiresAt: c.expiresAt,
    issuedAt: c.issuedAt,
  }));

  return {
    totalLiability: cardRows.reduce((s, c) => s + c.currentBalance, 0),
    activeCount: cardRows.length,
    expiringSoonCount: cards.filter((c) => c.expiresAt && c.expiresAt.getTime() - now < THIRTY_DAYS_MS).length,
    cards: cardRows,
  };
}

export async function getExpenseReport(branchId: string, range: DateRange) {
  const expenses = await prisma.expense.findMany({
    where: { branchId, status: 'APPROVED', createdAt: dateFilter(range) },
    include: { category: { select: { name: true } } },
  });

  const byCategory = new Map<string, { category: string; total: number; count: number }>();
  for (const e of expenses) {
    const row = byCategory.get(e.category.name) ?? { category: e.category.name, total: 0, count: 0 };
    row.total += e.amount.toNumber();
    row.count += 1;
    byCategory.set(e.category.name, row);
  }

  return {
    total: expenses.reduce((s, e) => s + e.amount.toNumber(), 0),
    count: expenses.length,
    byCategory: [...byCategory.values()],
  };
}

// Loyalty points and customers aren't branch-scoped in this schema, so this is a global report.
export async function getLoyaltyReport(range: DateRange) {
  const ledger = await prisma.loyaltyLedger.findMany({ where: { createdAt: dateFilter(range) } });
  const pointsEarned = ledger.filter((l) => l.type === 'EARN').reduce((s, l) => s + l.points, 0);
  const pointsRedeemed = ledger.filter((l) => l.type === 'REDEEM').reduce((s, l) => s + Math.abs(l.points), 0);

  const tiers = await prisma.loyaltyTier.findMany({ include: { _count: { select: { customers: true } } }, orderBy: { minPoints: 'asc' } });
  const topCustomers = await prisma.customer.findMany({
    orderBy: { loyaltyPoints: 'desc' },
    take: 10,
    select: { id: true, name: true, phone: true, loyaltyPoints: true, tier: { select: { name: true } } },
  });

  return {
    pointsEarned,
    pointsRedeemed,
    tierDistribution: tiers.map((t) => ({ tier: t.name, customerCount: t._count.customers })),
    topCustomers,
  };
}
