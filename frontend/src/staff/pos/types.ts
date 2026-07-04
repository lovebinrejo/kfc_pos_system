export interface ProductVariantOption {
  id: string;
  name: string;
  priceDelta: string;
}

export interface ModifierOptionOption {
  id: string;
  name: string;
  priceDelta: string;
}

export interface ModifierGroupOption {
  id: string;
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: ModifierOptionOption[];
}

export interface ProductOption {
  id: string;
  name: string;
  sku: string;
  basePrice: string;
  isAvailable: boolean;
  category: { id: string; name: string };
  variants: ProductVariantOption[];
  modifierGroups: { modifierGroup: ModifierGroupOption }[];
}

export interface DraftItem {
  key: string;
  productId: string;
  productName: string;
  variantId?: string;
  variantName?: string;
  unitPrice: number;
  quantity: number;
  modifierOptionIds: string[];
  modifierNames: string[];
  specialInstructions?: string;
}

export interface OrderItemRow {
  id: string;
  product: { name: string };
  variant: { name: string } | null;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  isVoided: boolean;
  kotStatus: string;
  modifiers: { modifierOption: { name: string; priceDelta: string } }[];
}

export interface OrderDiscountRow {
  id: string;
  amount: string;
  discount: { name: string; code: string | null } | null;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  type: string;
  table: { code: string } | null;
  customerId: string | null;
  customer: { id: string; name: string; phone: string; loyaltyPoints: number } | null;
  subtotal: string;
  taxTotal: string;
  discountTotal: string;
  grandTotal: string;
  items: OrderItemRow[];
  kots: { id: string; kotNumber: number; status: string }[];
  discounts: OrderDiscountRow[];
}

export interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  grandTotal: string;
  customerId: string | null;
  payments: { id: string; method: string; amount: string; status: string }[];
}
