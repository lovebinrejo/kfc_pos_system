import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { smsProvider } from '../../common/adapters/sms';
import type { ActorType, NotificationChannel } from '@pos/shared';

interface NotifyInput {
  recipientType: ActorType;
  recipientId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  relatedType?: string;
  relatedId?: string;
  /** Required to actually deliver the SMS channel; without it the row is written but stays PENDING. */
  phone?: string;
}

/** Generic notification dispatch used by low-stock alerts, campaign sends, and any future in-app/SMS/push event. */
export async function notify(input: NotifyInput) {
  const deliversImmediately = input.channel === 'IN_APP' || input.channel === 'PUSH';

  const notification = await prisma.notification.create({
    data: {
      recipientType: input.recipientType,
      recipientId: input.recipientId,
      channel: input.channel,
      title: input.title,
      body: input.body,
      relatedType: input.relatedType,
      relatedId: input.relatedId,
      status: deliversImmediately ? 'SENT' : 'PENDING',
      sentAt: deliversImmediately ? new Date() : undefined,
    },
  });

  if (input.channel === 'SMS') {
    if (!input.phone) {
      return prisma.notification.update({ where: { id: notification.id }, data: { status: 'FAILED' } });
    }
    try {
      await smsProvider.sendMessage(input.phone, input.body);
      return prisma.notification.update({ where: { id: notification.id }, data: { status: 'SENT', sentAt: new Date() } });
    } catch {
      return prisma.notification.update({ where: { id: notification.id }, data: { status: 'FAILED' } });
    }
  }

  return notification;
}

export function listNotifications(recipientType: ActorType, recipientId: string) {
  return prisma.notification.findMany({
    where: { recipientType, recipientId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export function countUnread(recipientType: ActorType, recipientId: string) {
  return prisma.notification.count({ where: { recipientType, recipientId, status: { not: 'READ' } } });
}

export async function markRead(recipientType: ActorType, recipientId: string, id: string) {
  const notification = await prisma.notification.findFirst({ where: { id, recipientType, recipientId } });
  if (!notification) throw AppError.notFound('Notification not found');
  return prisma.notification.update({ where: { id }, data: { status: 'READ', readAt: new Date() } });
}
