export interface ReceiptData {
  invoiceNumber: string;
  branchName: string;
  items: { name: string; quantity: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  issuedAt: string;
}

export interface KotPrintData {
  kotNumber: number;
  station: string;
  orderNumber: string;
  items: { name: string; quantity: number; specialInstructions?: string }[];
}

export interface PrintProvider {
  readonly name: string;
  printReceipt(data: ReceiptData): Promise<{ success: boolean; jobId: string }>;
  printKot(data: KotPrintData): Promise<{ success: boolean; jobId: string }>;
  openCashDrawer(terminalId: string): Promise<{ success: boolean }>;
}
