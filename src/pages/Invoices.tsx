import { useEffect, useState } from "react";
import { DownloadIcon, ExternalLinkIcon, ReceiptIcon } from "lucide-react";
import { Card, NinaPage, PageHeader, Tag } from "../components/nina";
import { Spinner } from "../components/ui/spinner";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { fetchPaidInvoices, formatInvoiceAmount, type PaidInvoice } from "../lib/invoices";

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—";

/** Page « Factures » : historique des factures payées de l'abonnement (Stripe). */
export const Invoices = (): JSX.Element => {
  const reveal = useStaggeredReveal();
  const [invoices, setInvoices] = useState<PaidInvoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPaidInvoices()
      .then((rows) => active && setInvoices(rows))
      .catch((loadError) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : "Impossible de charger les factures.");
        setInvoices([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Abonnement"
        title="Factures"
        description="L'historique de toutes vos factures payées, à consulter ou télécharger en PDF."
        actions={invoices && invoices.length > 0 ? <Tag tone="sage">{invoices.length} payée{invoices.length > 1 ? "s" : ""}</Tag> : undefined}
      />

      <Card {...reveal()}>
        {invoices === null ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[14px] text-nina-muted">
            <Spinner size="sm" />
            Chargement des factures…
          </div>
        ) : error ? (
          <p className="rounded-[18px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</p>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-nina-field text-nina-bordeaux">
              <ReceiptIcon className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <p className="m-0 text-[15px] font-bold">Aucune facture payée pour l'instant</p>
            <p className="m-0 max-w-[420px] text-[14px] text-nina-muted">
              Vos factures apparaîtront ici après chaque paiement de votre abonnement (l'essai gratuit n'est pas facturé).
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="hidden grid-cols-[1.2fr_1.6fr_1fr_auto] gap-4 px-4 text-[12px] font-bold uppercase tracking-[0.08em] text-nina-muted md:grid">
              <span>Date</span>
              <span>Facture</span>
              <span className="text-right">Montant</span>
              <span className="w-[176px]" />
            </div>
            {invoices.map((invoice) => (
              <div
                key={invoice.id}
                className="grid grid-cols-1 items-center gap-2 rounded-[18px] bg-nina-field px-4 py-3 md:grid-cols-[1.2fr_1.6fr_1fr_auto] md:gap-4"
              >
                <span className="text-[14px] font-bold">{formatDate(invoice.paidAt)}</span>
                <span className="min-w-0 text-[14px]">
                  <span className="block truncate font-semibold">{invoice.number ?? "Facture"}</span>
                  {invoice.description ? <span className="block truncate text-[12px] text-nina-muted">{invoice.description}</span> : null}
                </span>
                <span className="text-[15px] font-bold md:text-right">{formatInvoiceAmount(invoice.amountCents, invoice.currency)}</span>
                <span className="flex w-full gap-2 md:w-[176px] md:justify-end">
                  {invoice.pdfUrl ? (
                    <a
                      href={invoice.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-nina-bordeaux px-3.5 text-[13px] font-bold text-nina-card hover:bg-nina-bordeaux-hover"
                    >
                      <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
                      PDF
                    </a>
                  ) : null}
                  {invoice.hostedUrl ? (
                    <a
                      href={invoice.hostedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-nina-card px-3.5 text-[13px] font-bold text-nina-bordeaux hover:bg-nina-sand"
                    >
                      Voir
                      <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
                    </a>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </NinaPage>
  );
};
