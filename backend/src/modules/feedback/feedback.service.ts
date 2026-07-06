import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateFeedbackInput, RespondToFeedbackInput } from '@pos/shared';

const feedbackInclude = {
  order: { select: { orderNumber: true, branchId: true, type: true } },
  customer: { select: { name: true, phone: true } },
  respondedBy: { select: { name: true, employeeCode: true } },
} as const;

export async function createFeedback(customerId: string, input: CreateFeedbackInput) {
  const order = await prisma.order.findUnique({ where: { id: input.orderId } });
  if (!order || order.customerId !== customerId) throw AppError.notFound('Order not found');
  if (order.status !== 'COMPLETED') throw AppError.badRequest('Feedback can only be left on a completed order', 'ORDER_NOT_COMPLETED');

  const existing = await prisma.feedback.findFirst({ where: { orderId: order.id, customerId } });
  if (existing) throw AppError.conflict('Feedback has already been submitted for this order');

  const invoice = await prisma.invoice.findFirst({ where: { orderId: order.id } });

  return prisma.feedback.create({
    data: {
      orderId: order.id,
      invoiceId: invoice?.id,
      customerId,
      rating: input.rating,
      comment: input.comment,
    },
  });
}

export function getMyFeedback(customerId: string) {
  return prisma.feedback.findMany({
    where: { customerId },
    include: { order: { select: { orderNumber: true } } },
    orderBy: { createdAt: 'desc' },
  });
}

export function listFeedback(branchId: string) {
  return prisma.feedback.findMany({
    where: { order: { branchId } },
    include: feedbackInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function respondToFeedback(id: string, userId: string, input: RespondToFeedbackInput) {
  const feedback = await prisma.feedback.findUnique({ where: { id } });
  if (!feedback) throw AppError.notFound('Feedback not found');

  return prisma.feedback.update({
    where: { id },
    data: { response: input.response, respondedByUserId: userId },
    include: feedbackInclude,
  });
}
