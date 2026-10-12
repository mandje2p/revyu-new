import { CreditCardIcon, LockIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button, Card } from "../nina";
import { formatBillingDateLabel } from "../../lib/billing";

/** Écran affiché à la place des pages quand l'essai (ou la formule Test) est terminé sans paiement. */
export function TrialExpiredGate({ endedAt }: { endedAt: string | null }): JSX.Element {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-full items-center justify-center py-10">
      <Card className="w-full max-w-[560px] text-center" data-testid="trial-expired-gate">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-nina-tint text-nina-bordeaux">
          <LockIcon className="h-6 w-6" strokeWidth={2.5} />
        </span>
        <h1 className="mt-5 font-display text-[30px] font-normal leading-tight">Version d'essai expirée</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-nina-muted">
          Veuillez procéder au paiement pour activer vos services.
          {endedAt ? ` Votre accès d'essai a pris fin le ${formatBillingDateLabel(endedAt)}.` : ""} Vos réglages, votre jeu et vos
          données sont conservés : ils seront de nouveau disponibles dès l'activation de votre abonnement.
        </p>
        <Button className="mt-6 w-full sm:w-auto" onClick={() => navigate("/settings?abonnement=1")}>
          <CreditCardIcon className="h-4 w-4" strokeWidth={2.5} />
          Procéder au paiement
        </Button>
      </Card>
    </div>
  );
}
