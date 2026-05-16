export type QrSide = 'left' | 'right' | 'both' | 'unknown';

export interface Invoice {
  id: string;
  rawText: string;
  leftRawText?: string;
  rightRawText?: string;
  invoiceNo: string | null;
  qrSide: QrSide;
  notes: string;
  createdAt: string;
}

export interface CreateInvoicePayload {
  rawText: string;
  leftRawText?: string;
  rightRawText?: string;
  invoiceNo: string | null;
  qrSide: QrSide;
  notes: string;
}
