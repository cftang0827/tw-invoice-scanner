import type { CreateInvoicePayload, Invoice } from '../types';

const storageKey = 'taiwan-invoice-scanner:invoices';

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readInvoices(): Invoice[] {
  const stored = localStorage.getItem(storageKey);

  if (!stored) {
    return [];
  }

  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeInvoices(invoices: Invoice[]) {
  localStorage.setItem(storageKey, JSON.stringify(invoices));
}

function sortInvoices(invoices: Invoice[]) {
  return [...invoices].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function createInvoice(payload: CreateInvoicePayload): Promise<Invoice> {
  const invoice: Invoice = {
    id: createId(),
    rawText: payload.rawText,
    leftRawText: payload.leftRawText || '',
    rightRawText: payload.rightRawText || '',
    invoiceNo: payload.invoiceNo,
    qrSide: payload.qrSide,
    notes: payload.notes,
    createdAt: new Date().toISOString()
  };
  const invoices = readInvoices();

  writeInvoices(sortInvoices([invoice, ...invoices]));

  return invoice;
}

export async function getInvoices(): Promise<Invoice[]> {
  return sortInvoices(readInvoices());
}

export async function deleteInvoice(id: string): Promise<void> {
  writeInvoices(readInvoices().filter((invoice) => invoice.id !== id));
}
