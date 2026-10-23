import { API_BASE_URL, getStoredToken } from "./apiClient";

/** Facture Stripe payée, telle que renvoyée par `GET /api/billing/invoices`. */
export type PaidInvoice = {
  id: string;
  number: string | null;
  paidAt: string | null;
  amountCents: number;
  currency: string;
  description: string | null;
  hostedUrl: string | null;
  pdfUrl: string | null;
};

export async function fetchPaidInvoices(): Promise<PaidInvoice[]> {
  const response = await fetch(`${API_BASE_URL}/api/billing/invoices`, {
    headers: { Authorization: `Bearer ${getStoredToken() ?? ""}` },
  });
  const payload = (await response.json().catch(() => ({}))) as { invoices?: PaidInvoice[]; error?: string };
  if (!response.ok) throw new Error(payload.error ?? `Erreur ${response.status}`);
  return Array.isArray(payload.invoices) ? payload.invoices : [];
}

/** « 399,00 AED » à partir d'un montant Stripe en centimes. */
export function formatInvoiceAmount(amountCents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency.toUpperCase(), currencyDisplay: "code" }).format(amountCents / 100);
}
