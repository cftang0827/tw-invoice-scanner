const invoiceNoRegex = /^[A-Z]{2}[0-9]{8}$/;

export function parseInvoiceNo(rawText: string): string | null {
  const candidate = rawText.trim().slice(0, 10).toUpperCase();
  return invoiceNoRegex.test(candidate) ? candidate : null;
}
