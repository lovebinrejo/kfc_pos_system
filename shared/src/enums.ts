export const ActorType = { STAFF: 'STAFF', CUSTOMER: 'CUSTOMER', SYSTEM: 'SYSTEM' } as const;
export type ActorType = (typeof ActorType)[keyof typeof ActorType];

export const OrderType = { DINE_IN: 'DINE_IN', TAKEAWAY: 'TAKEAWAY', DELIVERY: 'DELIVERY' } as const;
export type OrderType = (typeof OrderType)[keyof typeof OrderType];

export const OrderStatus = {
  DRAFT: 'DRAFT',
  PLACED: 'PLACED',
  IN_KITCHEN: 'IN_KITCHEN',
  READY: 'READY',
  SERVED: 'SERVED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  VOIDED: 'VOIDED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const KotItemStatus = { PENDING: 'PENDING', IN_PROGRESS: 'IN_PROGRESS', READY: 'READY', SERVED: 'SERVED' } as const;
export type KotItemStatus = (typeof KotItemStatus)[keyof typeof KotItemStatus];

export const KotStatus = { NEW: 'NEW', ACKNOWLEDGED: 'ACKNOWLEDGED', PREPARING: 'PREPARING', READY: 'READY', SERVED: 'SERVED' } as const;
export type KotStatus = (typeof KotStatus)[keyof typeof KotStatus];

export const TableStatus = { AVAILABLE: 'AVAILABLE', OCCUPIED: 'OCCUPIED', RESERVED: 'RESERVED', CLEANING: 'CLEANING', OUT_OF_SERVICE: 'OUT_OF_SERVICE' } as const;
export type TableStatus = (typeof TableStatus)[keyof typeof TableStatus];

export const ShiftStatus = { OPEN: 'OPEN', CLOSED: 'CLOSED' } as const;
export type ShiftStatus = (typeof ShiftStatus)[keyof typeof ShiftStatus];

export const CashMovementType = { CASH_IN: 'CASH_IN', CASH_OUT: 'CASH_OUT', PETTY_EXPENSE: 'PETTY_EXPENSE', SALE_CASH: 'SALE_CASH', REFUND_CASH: 'REFUND_CASH' } as const;
export type CashMovementType = (typeof CashMovementType)[keyof typeof CashMovementType];

export const PaymentMethod = { CASH: 'CASH', CARD: 'CARD', UPI: 'UPI', WALLET: 'WALLET', LOYALTY_POINTS: 'LOYALTY_POINTS' } as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = { PENDING: 'PENDING', SUCCESS: 'SUCCESS', FAILED: 'FAILED', REFUNDED: 'REFUNDED' } as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const InvoiceStatus = { ISSUED: 'ISSUED', CANCELLED: 'CANCELLED', REFUNDED: 'REFUNDED' } as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

export const DiscountKind = { PERCENTAGE: 'PERCENTAGE', FLAT: 'FLAT' } as const;
export type DiscountKind = (typeof DiscountKind)[keyof typeof DiscountKind];

export const StockMovementType = { PURCHASE_IN: 'PURCHASE_IN', SALE_DEDUCTION: 'SALE_DEDUCTION', WASTAGE: 'WASTAGE', ADJUSTMENT: 'ADJUSTMENT', TRANSFER: 'TRANSFER' } as const;
export type StockMovementType = (typeof StockMovementType)[keyof typeof StockMovementType];

export const StockDirection = { IN: 'IN', OUT: 'OUT' } as const;
export type StockDirection = (typeof StockDirection)[keyof typeof StockDirection];

export const NotificationChannel = { IN_APP: 'IN_APP', SMS: 'SMS', PUSH: 'PUSH', EMAIL: 'EMAIL' } as const;
export type NotificationChannel = (typeof NotificationChannel)[keyof typeof NotificationChannel];

export const CampaignChannel = { WHATSAPP: 'WHATSAPP', SMS: 'SMS', FACEBOOK: 'FACEBOOK', LINKEDIN: 'LINKEDIN', EMAIL: 'EMAIL' } as const;
export type CampaignChannel = (typeof CampaignChannel)[keyof typeof CampaignChannel];

export const OtpPurpose = { CUSTOMER_LOGIN: 'CUSTOMER_LOGIN', CUSTOMER_SIGNUP: 'CUSTOMER_SIGNUP', BILLING_VERIFICATION: 'BILLING_VERIFICATION' } as const;
export type OtpPurpose = (typeof OtpPurpose)[keyof typeof OtpPurpose];

export const RoleName = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', OFFICER: 'OFFICER', CASHIER: 'CASHIER', KITCHEN: 'KITCHEN', WAITER: 'WAITER' } as const;
export type RoleName = (typeof RoleName)[keyof typeof RoleName];

export const Permission = {
  ORDER_VOID: 'order.void',
  ORDER_CREATE: 'order.create',
  ORDER_MANAGE: 'order.manage',
  DISCOUNT_APPLY: 'discount.apply',
  DISCOUNT_APPROVE_OVERRIDE: 'discount.approve.override',
  DISCOUNT_MANAGE: 'discount.manage',
  CASH_RECONCILE_OVERRIDE: 'cash.reconcile.override',
  PAYMENT_REFUND: 'payment.refund',
  PRICE_EDIT: 'price.edit',
  PRODUCT_MANAGE: 'product.manage',
  INVENTORY_MANAGE: 'inventory.manage',
  USER_MANAGE: 'user.manage',
  SHIFT_OPEN: 'shift.open',
  SHIFT_CLOSE: 'shift.close',
  KDS_ACCESS: 'kds.access',
  REPORTS_VIEW: 'reports.view',
  CAMPAIGN_MANAGE: 'campaign.manage',
  EXPENSE_MANAGE: 'expense.manage',
  BRANCH_MANAGE: 'branch.manage',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];
