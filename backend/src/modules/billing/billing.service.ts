import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch } from '../../sockets';
import { paymentProvider } from '../../common/adapters/payment';
import { printProvider } from '../../common/adapters/print';
import { nextInvoiceNumber } from './billing.helpers';
import { awardPoints, redeemPointsForAmount } from '../loyalty/loyalty.service';
import { redeemGiftCardForAmount } from '../gift-cards/gift-cards.service';
import { postJournalEntry } from '../accounting/accounting.service';
import type { CreatePaymentInput, RequestQrPaymentInput } from '@pos/shared';

const PAYMENT_METHOD_ACCOUNTS: Record<string, string> = {
  CASH: '1000-CASH',
  CARD: '1010-CARD-CLEARING',
  UPI: '1020-UPI-CLEARING',
  WALLET: '1030-WALLET-CLEARING',
  GIFT_CARD: '2100-GIFT-CARD-LIABILITY',
  LOYALTY_POINTS: '2200-LOYALTY-POINTS-LIABILITY',
};

const invoiceInclude = {
  taxLines: true,
  payments: true,
  order: { include: { items: { where: { isVoided: false }, include: { product: true } } } },
} satisfies Prisma.InvoiceInclude;

export async function getInvoice(id: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id }, include: invoiceInclude });
  if (!invoice) throw AppError.notFound('Invoice not found');
  return invoice;
}

export async function generateInvoice(orderId: string) {
  const existing = await prisma.invoice.findFirst({ where: { orderId, status: { not: 'CANCELLED' } }, include: invoiceInclude });
  if (existing) return existing;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { where: { isVoided: false }, include: { product: { include: { taxGroup: { include: { components: true } } } } } } },
  });
  if (!order) throw AppError.notFound('Order not found');
  if (['CANCELLED', 'VOIDED'].includes(order.status)) throw AppError.badRequest('Cannot invoice a cancelled/voided order', 'ORDER_FINALIZED');
  if (order.items.length === 0) throw AppError.badRequest('Order has no items to invoice', 'ORDER_EMPTY');

  const taxByName = new Map<string, { ratePercent: Prisma.Decimal; taxableAmount: Prisma.Decimal; taxAmount: Prisma.Decimal }>();
  for (const item of order.items) {
    for (const component of item.product.taxGroup?.components ?? []) {
      const entry = taxByName.get(component.name) ?? {
        ratePercent: component.ratePercent,
        taxableAmount: new Prisma.Decimal(0),
        taxAmount: new Prisma.Decimal(0),
      };
      entry.taxableAmount = entry.taxableAmount.add(item.lineTotal);
      entry.taxAmount = entry.taxAmount.add(item.lineTotal.mul(component.ratePercent).div(100));
      taxByName.set(component.name, entry);
    }
  }

  const preciseGrandTotal = order.subtotal.sub(order.discountTotal).add(order.taxTotal);
  const roundedGrandTotal = preciseGrandTotal.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  const roundOff = roundedGrandTotal.sub(preciseGrandTotal);

  const invoice = await prisma.$transaction(async (tx) => {
    const invoiceNumber = await nextInvoiceNumber(tx, order.branchId);

    return tx.invoice.create({
      data: {
        invoiceNumber,
        orderId,
        customerId: order.customerId,
        subtotal: order.subtotal,
        discountTotal: order.discountTotal,
        roundOff,
        grandTotal: roundedGrandTotal,
        taxLines: {
          create: [...taxByName.entries()].map(([taxName, t]) => ({
            taxName,
            ratePercent: t.ratePercent,
            taxableAmount: t.taxableAmount.toDecimalPlaces(2),
            taxAmount: t.taxAmount.toDecimalPlaces(2),
          })),
        },
      },
      include: invoiceInclude,
    });
  });

  emitToBranch(order.branchId, 'invoice.created', { invoiceId: invoice.id, orderId });
  return invoice;
}

function paidTotal(payments: { status: string; amount: Prisma.Decimal }[]): Prisma.Decimal {
  return payments.filter((p) => p.status === 'SUCCESS').reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
}

async function assertWithinRemainingBalance(invoiceId: string, amount: number) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { payments: true, order: true } });
  if (!invoice) throw AppError.notFound('Invoice not found');

  const remaining = invoice.grandTotal.sub(paidTotal(invoice.payments));
  if (new Prisma.Decimal(amount).greaterThan(remaining)) {
    throw AppError.badRequest(`Amount exceeds the remaining balance of ${remaining.toFixed(2)}`, 'AMOUNT_EXCEEDS_BALANCE');
  }
  return invoice;
}

/** High-value orders, and any loyalty/gift-card redemption, require the customer to verify a one-time code before payment finalizes. */
const BILLING_OTP_THRESHOLD_AMOUNT = 50;

async function assertOtpVerifiedIfRequired(invoice: { orderId: string; grandTotal: Prisma.Decimal; customerId: string | null }, method: string) {
  if (!invoice.customerId) return;
  const requiresOtp = invoice.grandTotal.greaterThan(BILLING_OTP_THRESHOLD_AMOUNT) || method === 'LOYALTY_POINTS' || method === 'GIFT_CARD';
  if (!requiresOtp) return;

  const verified = await prisma.otpVerification.findFirst({
    where: { orderId: invoice.orderId, purpose: 'BILLING_VERIFICATION', verifiedAt: { not: null } },
    orderBy: { verifiedAt: 'desc' },
  });
  if (!verified) {
    throw AppError.forbidden('This payment requires the customer to verify a one-time code first', 'OTP_VERIFICATION_REQUIRED');
  }
}

async function finalizeIfFullyPaid(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { payments: true, order: true } });
  if (!invoice) return;

  const remaining = invoice.grandTotal.sub(paidTotal(invoice.payments));
  if (remaining.greaterThan(0)) return;

  const order = invoice.order;
  if (order.status === 'COMPLETED') return;

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: 'COMPLETED' } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: 'COMPLETED', changedByUserId: order.createdByUserId } });
    if (order.tableId) {
      await tx.restaurantTable.update({ where: { id: order.tableId }, data: { status: 'CLEANING' } });
    }
    if (order.customerId) {
      await awardPoints(tx, order.customerId, order.id, invoice.grandTotal);
    }
  });

  const lines: { accountCode: string; debit: number; credit: number }[] = [
    { accountCode: '4000-SALES-REVENUE', debit: 0, credit: invoice.subtotal.sub(invoice.discountTotal).toNumber() },
    { accountCode: '2300-TAX-PAYABLE', debit: 0, credit: order.taxTotal.toNumber() },
  ];
  if (!invoice.roundOff.equals(0)) {
    if (invoice.roundOff.greaterThan(0)) lines.push({ accountCode: '4900-ROUNDING', debit: 0, credit: invoice.roundOff.toNumber() });
    else lines.push({ accountCode: '4900-ROUNDING', debit: invoice.roundOff.abs().toNumber(), credit: 0 });
  }
  for (const payment of invoice.payments.filter((p) => p.status === 'SUCCESS')) {
    lines.push({ accountCode: PAYMENT_METHOD_ACCOUNTS[payment.method] ?? '1000-CASH', debit: payment.amount.toNumber(), credit: 0 });
  }
  await postJournalEntry(order.branchId, 'INVOICE', invoice.id, `Sale — invoice ${invoice.invoiceNumber}`, lines);

  const receiptOrder = await prisma.order.findUniqueOrThrow({
    where: { id: order.id },
    include: { branch: true, items: { where: { isVoided: false }, include: { product: true } } },
  });

  await printProvider.printReceipt({
    invoiceNumber: invoice.invoiceNumber,
    branchName: receiptOrder.branch.name,
    items: receiptOrder.items.map((i) => ({ name: i.product.name, quantity: i.quantity, unitPrice: i.unitPrice.toNumber(), lineTotal: i.lineTotal.toNumber() })),
    subtotal: invoice.subtotal.toNumber(),
    discountTotal: invoice.discountTotal.toNumber(),
    taxTotal: order.taxTotal.toNumber(),
    grandTotal: invoice.grandTotal.toNumber(),
    issuedAt: invoice.issuedAt.toISOString(),
  });

  emitToBranch(order.branchId, 'order.updated', { orderId: order.id });
  if (order.tableId) emitToBranch(order.branchId, 'table.status.changed', { tableId: order.tableId, status: 'CLEANING' });
}

export async function createPayment(invoiceId: string, userId: string, input: CreatePaymentInput) {
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return existing;

  const invoice = await assertWithinRemainingBalance(invoiceId, input.amount);
  await assertOtpVerifiedIfRequired(invoice, input.method);

  let payment;
  if (input.method === 'CASH') {
    payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          invoiceId,
          method: 'CASH',
          amount: input.amount,
          status: 'SUCCESS',
          provider: 'mock',
          idempotencyKey: input.idempotencyKey,
        },
      });
      await tx.cashMovement.create({
        data: {
          shiftId: invoice.order.shiftId,
          type: 'SALE_CASH',
          amount: input.amount,
          reason: `Payment for invoice ${invoice.invoiceNumber}`,
          createdByUserId: userId,
        },
      });
      return created;
    });
  } else if (input.method === 'LOYALTY_POINTS') {
    if (!invoice.customerId) throw AppError.badRequest('Order has no customer to redeem points from', 'NO_CUSTOMER');
    payment = await prisma.$transaction(async (tx) => {
      await redeemPointsForAmount(tx, invoice.customerId!, invoice.orderId, input.amount);
      return tx.payment.create({
        data: { invoiceId, method: 'LOYALTY_POINTS', amount: input.amount, status: 'SUCCESS', provider: 'mock', idempotencyKey: input.idempotencyKey },
      });
    });
  } else if (input.method === 'GIFT_CARD') {
    if (!input.giftCardCode) throw AppError.badRequest('giftCardCode is required for gift card payments', 'GIFT_CARD_CODE_REQUIRED');
    payment = await prisma.$transaction(async (tx) => {
      const giftCardId = await redeemGiftCardForAmount(tx, input.giftCardCode!, invoice.orderId, input.amount);
      return tx.payment.create({
        data: { invoiceId, method: 'GIFT_CARD', amount: input.amount, status: 'SUCCESS', provider: 'mock', giftCardId, idempotencyKey: input.idempotencyKey },
      });
    });
  } else {
    const result = await paymentProvider.charge({ amount: input.amount, method: input.method });
    payment = await prisma.payment.create({
      data: {
        invoiceId,
        method: input.method,
        amount: input.amount,
        status: result.success ? 'SUCCESS' : 'FAILED',
        provider: paymentProvider.name,
        providerReferenceId: result.providerReferenceId,
        idempotencyKey: input.idempotencyKey,
        simulatedResponseJson: result.rawResponse as never,
      },
    });
  }

  if (payment.status === 'SUCCESS') await finalizeIfFullyPaid(invoiceId);
  return payment;
}

export async function requestQrPayment(invoiceId: string, input: RequestQrPaymentInput) {
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { payment: existing, qrPayload: (existing.simulatedResponseJson as { qrPayload?: string } | null)?.qrPayload };

  await assertWithinRemainingBalance(invoiceId, input.amount);
  const qr = await paymentProvider.generateQr(input.amount);

  const payment = await prisma.payment.create({
    data: {
      invoiceId,
      method: 'UPI',
      amount: input.amount,
      status: 'PENDING',
      provider: paymentProvider.name,
      providerReferenceId: qr.providerReferenceId,
      idempotencyKey: input.idempotencyKey,
      simulatedResponseJson: { qrPayload: qr.qrPayload },
    },
  });

  return { payment, qrPayload: qr.qrPayload };
}

export async function confirmQrPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw AppError.notFound('Payment not found');
  if (payment.method !== 'UPI') throw AppError.badRequest('Not a QR/UPI payment', 'NOT_QR_PAYMENT');
  if (payment.status !== 'PENDING') return payment;

  const updated = await prisma.payment.update({ where: { id: paymentId }, data: { status: 'SUCCESS' } });
  await finalizeIfFullyPaid(payment.invoiceId);
  return updated;
}
