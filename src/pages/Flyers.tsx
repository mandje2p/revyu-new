import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { AlertCircleIcon, CheckIcon, LockIcon, SparklesIcon, ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon, SendIcon, UploadIcon } from "lucide-react";
import { Button, Card, CardTitle, Field, Input, NinaPage, PageHeader, Tag, ninaButtonClasses } from "../components/nina";
import { useToast } from "../components/Toast";
import { FlyerVisual } from "../components/flyers/FlyerVisual";
import { AddressAutocompleteInput } from "../components/AddressAutocompleteInput";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { usePlanTier } from "../hooks/usePlanTier";
import { db, isDbConfigured } from "../lib/dbClient";
import { loadSelectedGameSnapshot, syncSnapshotToLocalStorage } from "../lib/adminGame";
import { loadOrgBusinessConfigsForOrg } from "../lib/orgConfigs";
import { resolvePlayLink } from "../lib/playLink";
import { FLYER_LOGO_ACCEPT, FLYER_LOGO_MAX_BYTES, loadFlyerLogo, saveFlyerLogo } from "../lib/flyerLogo";
import {
  DESIGNS,
  FREE_INTERIOR_QUANTITY,
  MAX_FLYER_QUANTITY,
  SUPPORTS,
  createFlyerOrder,
  designName,
  fetchFlyerOrders,
  type FlyerDesignId,
  type FlyerOrder,
  type FlyerSupport,
} from "../lib/flyers";

const STEPS = ["Support", "Design", "Quantité", "Production"] as const;
const QUICK_QUANTITIES: Record<FlyerSupport, number[]> = { interior: [30, 50, 100, 200], exterior: [1, 2, 5, 10] };
const ENGRAVE_COLOR = "#2f3235";
const isWide = (id: FlyerDesignId) => id === "interior_landscape" || id === "exterior_landscape";

const STATUS_LABELS: Record<string, string> = { pending: "Envoyée en production", shipped: "Expédiée", delivered: "Livrée" };
const STATUS_TONES: Record<string, "gold" | "sand" | "sage"> = { pending: "gold", shipped: "sand", delivered: "sage" };

const formatDate = (value?: string) =>
  value ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value)) : "";

const OptionCard = ({
  selected,
  onClick,
  children,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    aria-label={label}
    onClick={onClick}
    className={`relative flex flex-col rounded-[24px] p-4 text-left transition-colors ${
      selected ? "bg-nina-card ring-2 ring-nina-bordeaux" : "bg-nina-field hover:bg-nina-sand"
    }`}
  >
    {selected ? (
      <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-nina-bordeaux text-nina-card">
        <CheckIcon className="h-4 w-4" strokeWidth={3} />
      </span>
    ) : null}
    {children}
  </button>
);

/** Page « Flyer » : choix du support, du design, de la quantité puis envoi en production. */
export const Flyers = (): JSX.Element => {
  const reveal = useStaggeredReveal();
  const { pushToast } = useToast();
  const { badge, isLoading: isPlanLoading } = usePlanTier();
  const isPro = badge?.tier === "pro";
  const [step, setStep] = useState(0);
  const [support, setSupport] = useState<FlyerSupport>("interior");
  const [design, setDesign] = useState<FlyerDesignId>("interior_landscape");
  const [quantity, setQuantity] = useState(FREE_INTERIOR_QUANTITY);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  // Logo du flyer : téléversé ici, distinct du logo du jeu (centre de la roue).
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [isSavingLogo, setIsSavingLogo] = useState(false);
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [playUrl, setPlayUrl] = useState(() => resolvePlayLink());
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [engravedQrDataUrl, setEngravedQrDataUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<FlyerOrder[]>([]);
  const [lastOrder, setLastOrder] = useState<FlyerOrder | null>(null);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!isDbConfigured || !db) return;
      const snapshot = await loadSelectedGameSnapshot(db, window.localStorage).catch(() => null);
      if (!snapshot || !isMounted) return;
      syncSnapshotToLocalStorage(window.localStorage, snapshot);
      setPlayUrl(resolvePlayLink());
      setOrgId(snapshot.orgId);
      const flyerLogo = await loadFlyerLogo(db, snapshot.orgId).catch(() => null);
      if (!isMounted) return;
      setLogoDataUrl(flyerLogo);
      const business = await loadOrgBusinessConfigsForOrg(db, snapshot.orgId).catch(() => null);
      if (!isMounted || !business) return;
      setBusinessName(business.name);
      setDeliveryAddress((current) => current || business.address || "");
      setContactPhone((current) => current || business.phone || "");
    };
    Promise.all([load(), fetchFlyerOrders().then((rows) => isMounted && setOrders(rows)).catch(() => null)]).finally(
      () => isMounted && setIsLoading(false),
    );
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      QRCode.toDataURL(playUrl, { errorCorrectionLevel: "M", margin: 0, width: 360, color: { dark: "#1f1d1c", light: "#ffffff" } }),
      QRCode.toDataURL(playUrl, { errorCorrectionLevel: "M", margin: 0, width: 360, color: { dark: ENGRAVE_COLOR, light: "#00000000" } }),
    ])
      .then(([plain, engraved]) => {
        if (cancelled) return;
        setQrDataUrl(plain);
        setEngravedQrDataUrl(engraved);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [playUrl]);

  const selectSupport = (next: FlyerSupport) => {
    setSupport(next);
    setDesign(DESIGNS[next][0].id);
    setQuantity(next === "interior" ? FREE_INTERIOR_QUANTITY : 1);
  };

  const freeQuantity = support === "interior" ? Math.min(FREE_INTERIOR_QUANTITY, quantity) : 0;
  const visualProps = { logoDataUrl, qrDataUrl, engravedQrDataUrl, businessName };
  const canContinue = step !== 2 || (Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_FLYER_QUANTITY);

  const summary = useMemo(
    () => [
      ["Support", `${SUPPORTS[support].title} · ${SUPPORTS[support].material}`],
      ["Design", designName(design)],
      ["Quantité", `${quantity} ${SUPPORTS[support].quantityLabel}${freeQuantity ? ` · dont ${freeQuantity} offerts` : ""}`],
      ["Logo", logoDataUrl ? "Logo du flyer" : "Aucun logo"],
    ],
    [support, design, quantity, freeQuantity, logoDataUrl],
  );

  const handleSubmit = async () => {
    setError(null);
    if (!logoDataUrl) {
      setError("Ajoutez le logo de votre flyer avant de commander.");
      return;
    }
    if (!deliveryAddress.trim()) {
      setError("Indiquez l'adresse de livraison.");
      return;
    }
    setIsSubmitting(true);
    try {
      const { order } = await createFlyerOrder({ support, design, quantity, deliveryAddress, contactPhone, playUrl, logoDataUrl });
      setLastOrder(order);
      setOrders((current) => [{ ...order, created_at: new Date().toISOString() }, ...current]);
      pushToast({ tone: "success", message: "Commande envoyée en production." });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Impossible d'envoyer la commande.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateFlyerLogo = async (next: string | null) => {
    if (!orgId || !db) {
      pushToast({ tone: "error", message: "Établissement introuvable : rechargez la page." });
      return;
    }
    setIsSavingLogo(true);
    const ok = await saveFlyerLogo(db, orgId, next).catch(() => false);
    setIsSavingLogo(false);
    if (!ok) {
      pushToast({ tone: "error", message: "Impossible d'enregistrer le logo. Réessayez." });
      return;
    }
    setLogoDataUrl(next);
    pushToast({ tone: "success", message: next ? "Logo du flyer enregistré." : "Logo du flyer retiré." });
  };

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    if (!FLYER_LOGO_ACCEPT.split(",").includes(file.type)) {
      pushToast({ tone: "error", message: "Format accepté : PNG, JPG, WebP ou SVG." });
      return;
    }
    if (file.size > FLYER_LOGO_MAX_BYTES) {
      pushToast({ tone: "error", message: "Logo trop lourd : 5 Mo maximum." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") void updateFlyerLogo(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const restart = () => {
    setLastOrder(null);
    setStep(0);
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Supports physiques"
        title="Flyer"
        description="Choisissez votre support, votre design et la quantité : nous produisons et livrons vos supports avec votre logo et votre QR code."
      />

      {isPlanLoading ? (
        <p className="py-10 text-center text-[14px] text-nina-muted">Chargement…</p>
      ) : !isPro ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card {...reveal("lg:col-span-7 flex flex-col items-start gap-4")}>
            <span className="grid h-14 w-14 place-items-center rounded-full bg-nina-field text-nina-bordeaux">
              <LockIcon className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <h2 className="m-0 font-display text-[26px] font-normal">Réservé aux abonnés Pro</h2>
            <p className="m-0 max-w-[560px] text-[15px] leading-[1.6] text-nina-muted">
              La commande de supports physiques est incluse dans la formule Pro : cartes sur socle en bois pour l'intérieur
              ({FREE_INTERIOR_QUANTITY} exemplaires offerts) ou plaque aluminium gravée pour l'extérieur, avec votre logo et votre QR code.
            </p>
            <Link to="/settings" className={ninaButtonClasses("primary")}>
              <SparklesIcon className="h-4 w-4" strokeWidth={2.5} />
              Passer à Pro
            </Link>
          </Card>
          <Card {...reveal("lg:col-span-5 lg:self-start")} tone="sand">
            <CardTitle>Aperçu</CardTitle>
            <div className="mx-auto w-full">
              <FlyerVisual design="interior_landscape" {...visualProps} />
            </div>
          </Card>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-7")}>
          {lastOrder ? (
            <div className="flex flex-col items-start gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-nina-sage-bg text-nina-sage-ink">
                <CheckIcon className="h-6 w-6" strokeWidth={3} />
              </span>
              <h2 className="font-display text-[26px] leading-tight">Commande envoyée en production</h2>
              <p className="text-[14px] leading-relaxed text-nina-muted">
                {lastOrder.quantity} {SUPPORTS[lastOrder.support].quantityLabel} · design {designName(lastOrder.design)}. Nous vous
                contactons si besoin, puis nous expédions à : {lastOrder.delivery_address}
              </p>
              <Button variant="secondary" onClick={restart}>
                Nouvelle commande
              </Button>
            </div>
          ) : (
            <>
              <ol className="mb-6 flex flex-wrap gap-2" aria-label="Étapes">
                {STEPS.map((label, index) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => index < step && setStep(index)}
                      disabled={index > step}
                      aria-current={index === step ? "step" : undefined}
                      className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-bold transition-colors ${
                        index === step
                          ? "bg-nina-bordeaux text-nina-card"
                          : index < step
                            ? "bg-nina-sand text-nina-bordeaux hover:bg-nina-sand-hover"
                            : "bg-nina-field text-nina-muted"
                      }`}
                    >
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-black/10 text-[11px]">
                        {index < step ? <CheckIcon className="h-3 w-3" strokeWidth={3.5} /> : index + 1}
                      </span>
                      {label}
                    </button>
                  </li>
                ))}
              </ol>

              {step === 0 ? (
                <div>
                  <CardTitle>Où sera placé votre support ?</CardTitle>
                  <div role="radiogroup" aria-label="Type de support" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(Object.keys(SUPPORTS) as FlyerSupport[]).map((key) => (
                      <OptionCard key={key} selected={support === key} onClick={() => selectSupport(key)} label={SUPPORTS[key].title}>
                        <div className={`mx-auto mb-4 pt-2 ${isWide(DESIGNS[key][0].id) ? "w-[70%] sm:w-full" : "w-[42%] sm:w-[62%]"}`}>
                          <FlyerVisual design={DESIGNS[key][0].id} {...visualProps} />
                        </div>
                        <div className="font-display text-[22px] leading-tight">{SUPPORTS[key].title}</div>
                        <div className="mt-1 text-[14px] font-bold text-nina-bordeaux">{SUPPORTS[key].material}</div>
                        <div className="mt-1 text-[13px] text-nina-muted">{SUPPORTS[key].description}</div>
                        {key === "interior" ? (
                          <Tag tone="sage" className="mt-3 self-start">
                            {FREE_INTERIOR_QUANTITY} exemplaires offerts
                          </Tag>
                        ) : null}
                      </OptionCard>
                    ))}
                  </div>
                </div>
              ) : null}

              {step === 1 ? (
                <div>
                  <CardTitle>Choisissez votre design</CardTitle>
                  <div role="radiogroup" aria-label="Design" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {DESIGNS[support].map((option) => (
                      <OptionCard key={option.id} selected={design === option.id} onClick={() => setDesign(option.id)} label={option.name}>
                        <div className={`mx-auto mb-4 pt-2 ${isWide(option.id) ? "w-[80%] sm:w-full" : "w-[45%] sm:w-[62%]"}`}>
                          <FlyerVisual design={option.id} {...visualProps} withSupport={false} />
                        </div>
                        <div className="font-display text-[20px] leading-tight">{option.name}</div>
                        <div className="mt-1 text-[13px] text-nina-muted">{option.hint}</div>
                      </OptionCard>
                    ))}
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div>
                  <CardTitle>Combien de {SUPPORTS[support].quantityLabel} ?</CardTitle>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="secondary"
                      aria-label="Diminuer la quantité"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                    >
                      <MinusIcon className="h-4 w-4" strokeWidth={3} />
                    </Button>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_FLYER_QUANTITY}
                      aria-label="Quantité"
                      value={Number.isFinite(quantity) ? quantity : ""}
                      onChange={(event) => setQuantity(Math.floor(Number(event.target.value)))}
                      className="w-28 text-center text-[18px]"
                    />
                    <Button
                      variant="secondary"
                      aria-label="Augmenter la quantité"
                      onClick={() => setQuantity((q) => Math.min(MAX_FLYER_QUANTITY, (q || 0) + 1))}
                      disabled={quantity >= MAX_FLYER_QUANTITY}
                    >
                      <PlusIcon className="h-4 w-4" strokeWidth={3} />
                    </Button>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {QUICK_QUANTITIES[support].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setQuantity(value)}
                        className={`h-9 rounded-full px-4 text-[13px] font-bold transition-colors ${
                          quantity === value ? "bg-nina-bordeaux text-nina-card" : "bg-nina-field text-nina-bordeaux hover:bg-nina-sand"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                  {support === "interior" ? (
                    <div className="mt-5 rounded-[20px] bg-nina-sage-bg px-4 py-3 text-[14px] font-semibold text-nina-sage-ink">
                      {FREE_INTERIOR_QUANTITY} exemplaires offerts
                      {quantity > FREE_INTERIOR_QUANTITY ? ` · ${quantity - FREE_INTERIOR_QUANTITY} supplémentaires` : ""}
                    </div>
                  ) : null}
                  {!canContinue ? (
                    <p className="mt-3 text-[13px] font-semibold text-nina-bordeaux">
                      Indiquez une quantité entre 1 et {MAX_FLYER_QUANTITY}.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {step === 3 ? (
                <div>
                  <CardTitle>Récapitulatif</CardTitle>
                  <div className="flex flex-col gap-2">
                    {summary.map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between gap-4 rounded-[18px] bg-nina-field px-4 py-3 text-[14px]">
                        <span className="text-nina-muted">{label}</span>
                        <span className="text-right font-bold">{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 flex flex-col gap-4">
                    <Field label="Adresse de livraison" htmlFor="flyer-address" hint="Commencez à taper puis choisissez l'adresse proposée.">
                      <AddressAutocompleteInput
                        id="flyer-address"
                        value={deliveryAddress}
                        onChange={setDeliveryAddress}
                        placeholder="Numéro, rue, ville…"
                      />
                    </Field>
                    <Field label="Téléphone de contact" htmlFor="flyer-phone" hint="Utilisé uniquement pour la livraison.">
                      <Input id="flyer-phone" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="+971 …" />
                    </Field>
                  </div>
                  {error ? (
                    <div className="mt-4 rounded-[18px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</div>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-6 flex items-center justify-between gap-3">
                <Button variant="secondary" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || isSubmitting}>
                  <ChevronLeftIcon className="h-4 w-4" strokeWidth={2.75} />
                  Retour
                </Button>
                {step < STEPS.length - 1 ? (
                  <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
                    Continuer
                    <ChevronRightIcon className="h-4 w-4" strokeWidth={2.75} />
                  </Button>
                ) : (
                  <Button onClick={handleSubmit} disabled={isSubmitting}>
                    <SendIcon className="h-4 w-4" strokeWidth={2.5} />
                    {isSubmitting ? "Envoi…" : "Envoyer en production"}
                  </Button>
                )}
              </div>
            </>
          )}
        </Card>

        <div {...reveal("flex flex-col gap-4 lg:col-span-5 lg:self-start")}>
          <Card>
            <CardTitle className="mb-1">Logo du flyer</CardTitle>
            <p className="text-[13px] leading-relaxed text-nina-muted">
              Ce logo est imprimé sur vos flyers et plaques. Il est <span className="font-bold text-nina-ink">différent du logo du jeu</span>{" "}
              (celui au centre de la roue, dans Jeu &amp; personnalisation) : envoyez ici une version haute définition, idéalement un PNG sur
              fond transparent ou un SVG.
            </p>
            <div className="mt-4 flex items-center gap-4 rounded-[20px] bg-nina-field p-3">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-nina-card">
                {logoDataUrl ? (
                  <img src={logoDataUrl} alt="Logo du flyer" className="h-full w-full object-contain p-1.5" />
                ) : (
                  <AlertCircleIcon className="h-5 w-5 text-nina-bordeaux" strokeWidth={2.5} />
                )}
              </span>
              <div className="min-w-0 text-[13px]">
                <div className="font-bold">{logoDataUrl ? "Logo du flyer ajouté" : "Aucun logo de flyer"}</div>
                <div className="text-nina-muted">PNG, JPG, WebP ou SVG · 5 Mo max</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <label className={`${ninaButtonClasses("primary", "sm")} cursor-pointer ${isSavingLogo || isLoading ? "pointer-events-none opacity-60" : ""}`}>
                <UploadIcon className="h-4 w-4" strokeWidth={2.5} />
                {logoDataUrl ? "Remplacer" : "Téléverser le logo du flyer"}
                <input
                  type="file"
                  accept={FLYER_LOGO_ACCEPT}
                  className="sr-only"
                  aria-label="Logo du flyer"
                  onChange={(event) => {
                    handleLogoFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              {logoDataUrl ? (
                <Button variant="secondary" size="sm" onClick={() => void updateFlyerLogo(null)} disabled={isSavingLogo}>
                  Retirer
                </Button>
              ) : null}
            </div>
          </Card>

          <Card tone="sand">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="mb-0">Aperçu</CardTitle>
              <Tag tone="neutral" className="bg-nina-card text-nina-bordeaux">
                {SUPPORTS[support].title} · {designName(design)}
              </Tag>
            </div>
            <div className={`mx-auto mt-5 ${isWide(design) ? "w-full" : "w-[62%] sm:w-[66%]"}`}>
              <FlyerVisual design={design} {...visualProps} />
            </div>

            <p className="mt-4 text-[12px] text-nina-muted">Le QR code renvoie vers votre jeu. Rendu final ajusté par notre équipe avant production.</p>
          </Card>

          {orders.length > 0 ? (
            <Card>
              <CardTitle>Mes commandes</CardTitle>
              <div className="flex flex-col gap-2">
                {orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between gap-3 rounded-[18px] bg-nina-field px-4 py-3">
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold">
                        {SUPPORTS[order.support]?.title ?? order.support} · {designName(order.design)} × {order.quantity}
                      </div>
                      <div className="text-[12px] text-nina-muted">{formatDate(order.created_at)}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Tag tone={STATUS_TONES[order.status] ?? "gold"}>{STATUS_LABELS[order.status] ?? order.status}</Tag>
                      {order.status !== "pending" && order.status_updated_at ? (
                        <span className="text-[11px] text-nina-muted">le {formatDate(order.status_updated_at)}</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
      )}
    </NinaPage>
  );
};

