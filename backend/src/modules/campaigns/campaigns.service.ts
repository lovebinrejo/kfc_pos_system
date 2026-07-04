import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { smsProvider } from '../../common/adapters/sms';
import { socialProvider } from '../../common/adapters/social';
import { notify } from '../notifications/notifications.service';
import { resolveSegmentCustomerIds } from '../segments/segments.service';
import type { CreateCampaignInput, SegmentCriteria, UpdateCampaignInput } from '@pos/shared';
import type { Customer } from '@prisma/client';

const campaignInclude = {
  segment: true,
  linkedDiscount: true,
  _count: { select: { recipients: true } },
} as const;

export function listCampaigns() {
  return prisma.campaign.findMany({ orderBy: { createdAt: 'desc' }, include: campaignInclude });
}

export async function getCampaign(id: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { ...campaignInclude, recipients: { include: { customer: true }, orderBy: { sentAt: 'desc' } } },
  });
  if (!campaign) throw AppError.notFound('Campaign not found');
  return campaign;
}

export function createCampaign(input: CreateCampaignInput, userId: string) {
  return prisma.campaign.create({
    data: {
      name: input.name,
      channel: input.channel,
      messageTemplate: input.messageTemplate,
      linkedDiscountId: input.linkedDiscountId,
      segmentId: input.segmentId,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
      status: input.scheduledAt ? 'SCHEDULED' : 'DRAFT',
      createdByUserId: userId,
    },
    include: campaignInclude,
  });
}

async function requireDraftCampaign(id: string) {
  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) throw AppError.notFound('Campaign not found');
  if (campaign.status !== 'DRAFT' && campaign.status !== 'SCHEDULED') {
    throw AppError.conflict('Only draft or scheduled campaigns can be modified');
  }
  return campaign;
}

export async function updateCampaign(id: string, input: UpdateCampaignInput) {
  await requireDraftCampaign(id);
  const scheduledAt = input.scheduledAt === undefined ? undefined : input.scheduledAt ? new Date(input.scheduledAt) : null;
  return prisma.campaign.update({
    where: { id },
    data: {
      name: input.name,
      messageTemplate: input.messageTemplate,
      linkedDiscountId: input.linkedDiscountId,
      segmentId: input.segmentId,
      scheduledAt,
      status: scheduledAt === undefined ? undefined : scheduledAt ? 'SCHEDULED' : 'DRAFT',
    },
    include: campaignInclude,
  });
}

export async function deleteCampaign(id: string) {
  await requireDraftCampaign(id);
  await prisma.campaign.delete({ where: { id } });
}

function personalizeMessage(template: string, customer: Customer, discountCode: string | null) {
  return template.replace(/\{\{\s*name\s*\}\}/gi, customer.name).replace(/\{\{\s*code\s*\}\}/gi, discountCode ?? '');
}

function isOptedIn(customer: Customer, channel: string) {
  if (channel === 'SMS') return customer.smsMarketingOptIn;
  if (channel === 'WHATSAPP') return customer.whatsappMarketingOptIn;
  if (channel === 'EMAIL') return customer.emailOptIn;
  return true; // FACEBOOK/LINKEDIN are page-level broadcasts, not modeled per-customer opt-in
}

export async function sendCampaignNow(id: string) {
  const campaign = await prisma.campaign.findUnique({ where: { id }, include: { segment: true, linkedDiscount: true } });
  if (!campaign) throw AppError.notFound('Campaign not found');
  if (campaign.status === 'SENDING' || campaign.status === 'SENT') {
    throw AppError.conflict('This campaign has already been sent');
  }

  const customerIds = campaign.segment
    ? await resolveSegmentCustomerIds(campaign.segment.criteriaJson as SegmentCriteria)
    : (await prisma.customer.findMany({ select: { id: true } })).map((c) => c.id);

  const customers = await prisma.customer.findMany({ where: { id: { in: customerIds } } });
  const targets = customers.filter((c) => isOptedIn(c, campaign.channel));

  await prisma.campaign.update({ where: { id }, data: { status: 'SENDING' } });

  await prisma.campaignRecipient.createMany({
    data: targets.map((c) => ({ campaignId: id, customerId: c.id, status: 'PENDING' as const })),
  });
  const recipients = await prisma.campaignRecipient.findMany({ where: { campaignId: id } });
  const recipientByCustomerId = new Map(recipients.map((r) => [r.customerId, r]));

  for (const customer of targets) {
    const message = personalizeMessage(campaign.messageTemplate, customer, campaign.linkedDiscount?.code ?? null);
    const recipient = recipientByCustomerId.get(customer.id);
    if (!recipient) continue;

    try {
      let providerMessageId: string | undefined;
      if (campaign.channel === 'SMS') {
        await smsProvider.sendMessage(customer.phone, message);
      } else {
        const result = await socialProvider.sendMessage({ channel: campaign.channel, recipient: customer.phone, content: message });
        providerMessageId = result.providerMessageId;
      }
      await prisma.campaignRecipient.update({
        where: { id: recipient.id },
        data: { status: 'SENT', sentAt: new Date(), providerMessageId },
      });
      await notify({
        recipientType: 'CUSTOMER',
        recipientId: customer.id,
        channel: 'IN_APP',
        title: campaign.name,
        body: message,
        relatedType: 'Campaign',
        relatedId: campaign.id,
      });
    } catch {
      await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'FAILED' } });
    }
  }

  await prisma.campaign.update({ where: { id }, data: { status: 'SENT' } });
  return getCampaign(id);
}
