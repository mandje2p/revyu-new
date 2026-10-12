import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button, Field, Input, Modal, SegmentedControl, Toggle } from "../nina";
import { useToast } from "../Toast";
import { createAdminAccount, formatAdminDate, type CreateAdminAccountResult } from "../../lib/adminApi";

type PlanChoice = "test" | "none";

const PLAN_OPTIONS: { value: PlanChoice; label: string }[] = [
  { value: "test", label: "Test" },
  { value: "none", label: "Sans abonnement" },
];

const DURATION_PRESETS = [7, 14, 30];

type Props = {
  open: boolean;
  onClose: () => void;
  /** Appelé après la création, pour recharger la liste. */
  onCreated: (result: CreateAdminAccountResult) => void;
  onOpenAccount: (userId: string) => void;
};

/** Création d'un compte client par le super admin, avec une formule « Test » de durée libre. */
export function CreateAccountModal({ open, onClose, onCreated, onOpenAccount }: Props): JSX.Element {
  const { pushToast } = useToast();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [plan, setPlan] = useState<PlanChoice>("test");
  const [testDays, setTestDays] = useState("14");
  const [sendInvite, setSendInvite] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateAdminAccountResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmail("");
    setFullName("");
    setPhone("");
    setPlan("test");
    setTestDays("14");
    setSendInvite(true);
    setError(null);
    setResult(null);
  }, [open]);

  const days = Math.round(Number(testDays));
  const isDaysValid = Number.isFinite(days) && days >= 1 && days <= 365;
  const canSubmit = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (plan === "none" || isDaysValid) && !isSaving;

  const submit = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const created = await createAdminAccount({
        email: email.trim(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        testDays: plan === "test" ? days : null,
        sendInvite,
      });
      setResult(created);
      onCreated(created);
      pushToast({ tone: "success", message: `Compte ${email.trim()} créé.` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer le compte");
    } finally {
      setIsSaving(false);
    }
  };

  const copyInvite = async () => {
    if (!result?.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(result.inviteUrl);
      pushToast({ tone: "success", message: "Lien d'invitation copié." });
    } catch {
      pushToast({ tone: "error", message: "Copie impossible depuis ce navigateur." });
    }
  };

  if (result) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Compte créé"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Fermer
            </Button>
            <Button onClick={() => onOpenAccount(result.userId)}>Voir la fiche</Button>
          </div>
        }
      >
        <div className="space-y-3 text-[14px]">
          <div className="flex items-start gap-3 rounded-[20px] bg-nina-field px-4 py-3">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-nina-bordeaux" strokeWidth={3} />
            <div>
              <div className="font-bold">{email.trim()}</div>
              <div className="text-nina-muted">
                {result.currentPeriodEnd
                  ? `Test actif jusqu'au ${formatAdminDate(result.currentPeriodEnd, true)}, puis accès bloqué jusqu'au paiement.`
                  : "Sans abonnement : le client devra choisir une formule pour activer ses services."}
              </div>
            </div>
          </div>
          <p className="text-nina-muted">
            {result.inviteSent
              ? "Un e-mail d'invitation a été envoyé pour qu'il choisisse son mot de passe."
              : "Aucun e-mail envoyé : transmettez ce lien au client pour qu'il choisisse son mot de passe."}
          </p>
          {result.inviteUrl ? (
            <div className="flex items-center gap-2">
              <Input readOnly value={result.inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Lien d'invitation" />
              <Button variant="secondary" size="sm" onClick={() => void copyInvite()}>
                <CopyIcon className="h-4 w-4" strokeWidth={2.5} />
                Copier
              </Button>
            </div>
          ) : null}
          <p className="text-[12px] text-nina-muted">Lien valable 7 jours, utilisable une seule fois.</p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Créer un utilisateur"
      description="Le compte est créé avec l'adresse confirmée. Le client choisit son mot de passe via le lien d'invitation."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Annuler
          </Button>
          <Button onClick={() => void submit()} disabled={!canSubmit}>
            {isSaving ? "Création…" : "Créer le compte"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="E-mail" htmlFor="create-account-email">
          <Input id="create-account-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@etablissement.com" autoFocus />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nom (optionnel)" htmlFor="create-account-name">
            <Input id="create-account-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prénom Nom" />
          </Field>
          <Field label="Téléphone (optionnel)" htmlFor="create-account-phone">
            <Input id="create-account-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+33 6 …" />
          </Field>
        </div>

        <Field label="Type d'abonnement">
          <SegmentedControl<PlanChoice> ariaLabel="Type d'abonnement" value={plan} options={PLAN_OPTIONS} onChange={setPlan} />
        </Field>

        {plan === "test" ? (
          <Field
            label="Durée du test (jours)"
            htmlFor="create-account-days"
            error={isDaysValid ? undefined : "Entre 1 et 365 jours"}
            hint="Accès complet pendant cette durée, sans carte bancaire. Ensuite, l'app se bloque et invite le client à payer."
          >
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="create-account-days"
                type="number"
                min={1}
                max={365}
                value={testDays}
                onChange={(e) => setTestDays(e.target.value)}
                className="w-28"
              />
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTestDays(String(preset))}
                  className={`h-9 rounded-full px-3 text-[13px] font-bold transition-colors ${
                    days === preset ? "bg-nina-bordeaux text-nina-card" : "bg-nina-field text-nina-bordeaux hover:bg-nina-sand"
                  }`}
                >
                  {preset} j
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        <div className="flex items-center justify-between gap-4 rounded-[20px] bg-nina-field px-4 py-3">
          <div>
            <div className="text-[14px] font-bold">Envoyer l'e-mail d'invitation</div>
            <div className="text-[12px] text-nina-muted">Sinon, vous copierez le lien vous-même.</div>
          </div>
          <Toggle checked={sendInvite} onChange={setSendInvite} label="Envoyer l'e-mail d'invitation" />
        </div>

        {error ? <p className="rounded-[16px] bg-nina-tint px-3 py-2 text-[13px] font-semibold text-nina-bordeaux">{error}</p> : null}
      </div>
    </Modal>
  );
}
