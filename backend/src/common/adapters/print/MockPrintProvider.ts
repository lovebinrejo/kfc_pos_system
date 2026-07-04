import crypto from 'node:crypto';
import type { KotPrintData, PrintProvider, ReceiptData } from './PrintProvider.interface';

/**
 * Simulates a receipt/KOT printer and cash-drawer kick (stand-in for a local
 * ESC/POS bridge) so billing and KOT-firing work with no physical hardware.
 * The actual receipt/KOT rendering happens client-side via browser print CSS;
 * this just logs the job and hands back a job id like a real print spooler would.
 */
export class MockPrintProvider implements PrintProvider {
  readonly name = 'mock';

  async printReceipt(data: ReceiptData): Promise<{ success: boolean; jobId: string }> {
    console.log(`[MockPrintProvider] Receipt for invoice ${data.invoiceNumber}, total ${data.grandTotal}`);
    return { success: true, jobId: `mock_print_${crypto.randomUUID()}` };
  }

  async printKot(data: KotPrintData): Promise<{ success: boolean; jobId: string }> {
    console.log(`[MockPrintProvider] KOT #${data.kotNumber} for order ${data.orderNumber} at ${data.station}`);
    return { success: true, jobId: `mock_print_${crypto.randomUUID()}` };
  }

  async openCashDrawer(terminalId: string): Promise<{ success: boolean }> {
    console.log(`[MockPrintProvider] Cash drawer kick for terminal ${terminalId}`);
    return { success: true };
  }
}
