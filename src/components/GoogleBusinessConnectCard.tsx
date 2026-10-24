import { useEffect, useState } from "react";
import { CheckIcon, LinkIcon, LogOutIcon } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { Button, Card, Select, Tag } from "./nina";
import { useToast } from "./Toast";
import {
  connectGoogleBusiness,
  disconnectGoogleBusiness,
  fetchGoogleBusinessLocations,
  selectGoogleBusinessLocation,
  type GoogleBusinessLocation,
  type GoogleBusinessStatus,
} from "../lib/googleBusiness";

type Props = {
  status: GoogleBusinessStatus | null;
  onStatusChange: (status: GoogleBusinessStatus) => void;
  className?: string;
  style?: React.CSSProperties;
};

/**
 * Connexion de la fiche Google Business Profile : nécessaire pour publier les réponses sur Google
 * et pour les réponses automatiques. Tant que Google n'a pas ouvert l'accès à l'API, la carte l'annonce.
 */
export function GoogleBusinessConnectCard({ status, onStatusChange, className, style }: Props): JSX.Element | null {
  const { pushToast } = useToast();
  const [locations, setLocations] = useState<GoogleBusinessLocation[] | null>(null);
  const [selected, setSelected] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const needsLocation = Boolean(status?.connected && !status.location);

  useEffect(() => {
    if (!needsLocation) return;
    let cancelled = false;
    fetchGoogleBusinessLocations()
      .then((items) => {
        if (cancelled) return;
        setLocations(items);
        setSelected(items[0]?.locationName ?? "");
      })
      .catch((error) => {
        if (!cancelled) pushToast({ tone: "error", message: error instanceof Error ? error.message : "Impossible de lister vos établissements." });
      });
    return () => {
      cancelled = true;
    };
  }, [needsLocation, pushToast]);

  if (!status) return null;

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    try {
      await action();
    } catch (error) {
      pushToast({ tone: "error", message: error instanceof Error ? error.message : "Une erreur est survenue." });
    } finally {
      setIsBusy(false);
    }
  };

  const header = (
    <div className="mb-1 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-nina-field">
          <BrandLogo domain="google.com" alt="Google" className="h-4 w-4" />
        </span>
        <h2 className="font-display text-[22px] font-normal leading-tight">Fiche Google</h2>
      </div>
      {!status.enabled ? <Tag tone="neutral">Bientôt</Tag> : status.connected && status.location ? <Tag tone="sage">Connectée</Tag> : null}
    </div>
  );

  if (!status.enabled) {
    return (
      <Card className={className} style={style}>
        {header}
        <p className="text-[14px] leading-relaxed text-nina-muted">
          La publication des réponses directement sur Google et les réponses automatiques arrivent bientôt : la validation de Nina par Google est en
          cours. En attendant, copiez votre réponse validée et collez-la sur Google.
        </p>
      </Card>
    );
  }

  if (!status.connected) {
    return (
      <Card className={className} style={style}>
        {header}
        <p className="mb-4 text-[14px] leading-relaxed text-nina-muted">
          Connectez votre fiche Google pour publier vos réponses en un clic et activer les réponses automatiques.
        </p>
        <Button onClick={() => void run(connectGoogleBusiness)} disabled={isBusy}>
          <LinkIcon className="h-4 w-4" strokeWidth={2.5} />
          Connecter ma fiche Google
        </Button>
      </Card>
    );
  }

  return (
    <Card className={className} style={style}>
      {header}
      {status.location ? (
        <div className="mt-3 rounded-[20px] bg-nina-field px-4 py-3">
          <div className="flex items-center gap-2 text-[15px] font-bold">
            <CheckIcon className="h-4 w-4 text-nina-sage-ink" strokeWidth={3} />
            {status.location.title ?? "Établissement relié"}
          </div>
          {status.googleEmail ? <div className="mt-0.5 text-[13px] text-nina-muted">Compte Google : {status.googleEmail}</div> : null}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-[14px] text-nina-muted">Choisissez l'établissement à relier à Nina.</p>
          {locations === null ? (
            <p className="text-[13px] text-nina-muted">Chargement de vos établissements…</p>
          ) : locations.length === 0 ? (
            <p className="text-[13px] font-semibold text-nina-bordeaux">
              Aucun établissement sur ce compte Google. Connectez le compte propriétaire ou gestionnaire de la fiche.
            </p>
          ) : (
            <>
              <Select aria-label="Établissement Google" value={selected} onChange={(event) => setSelected(event.target.value)}>
                {locations.map((location) => (
                  <option key={location.locationName} value={location.locationName}>
                    {[location.title, location.address].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </Select>
              <Button
                onClick={() =>
                  void run(async () => {
                    const { location } = await selectGoogleBusinessLocation(selected);
                    onStatusChange({ ...status, location });
                    pushToast({ tone: "success", message: "Établissement relié." });
                  })
                }
                disabled={isBusy || !selected}
              >
                Relier cet établissement
              </Button>
            </>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() =>
          void run(async () => {
            await disconnectGoogleBusiness();
            onStatusChange({ enabled: true, connected: false });
            pushToast({ tone: "success", message: "Fiche Google déconnectée." });
          })
        }
        disabled={isBusy}
        className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-nina-muted hover:text-nina-bordeaux"
      >
        <LogOutIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
        Déconnecter
      </button>
    </Card>
  );
}
