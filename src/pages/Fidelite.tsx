import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { LoyaltyAdminApp, LoyaltyCardApp, LoyaltySignupApp, LoyaltyTillApp } from "loyalty-kit/spa";
import "loyalty-kit/admin.css";
import "loyalty-kit/public.css";
import "../styles/loyalty.css";
import { Card, NinaPage, PageHeader } from "../components/nina";
import { Spinner } from "../components/ui/spinner";
import { TrialExpiredGate } from "../components/billing/TrialExpiredGate";
import { useBillingAccess } from "../hooks/useBillingAccess";
import { LOYALTY_API, LOYALTY_TILL_PATH, loyaltyPaths, openLoyaltySession, type LoyaltySession } from "../lib/loyalty";

// Onglet Fidélité (loyalty-kit) : une page de Nina par section, avec le titre de Nina ; les écrans viennent du kit.

type Section = "tableau" | "membres" | "programme" | "carte" | "formulaire";

const SECTIONS: Record<Section, { title: string; description: string }> = {
  tableau: { title: "Tableau de bord", description: "Les ventes de vos membres, les retours après relance et le parrainage." },
  membres: { title: "Membres", description: "Vos clients fidèles : recherche, fiche, achats en boutique et récompenses." },
  programme: { title: "Programme", description: "Paliers, carte Premium, bienvenue, anniversaire, relance des absents et parrainage." },
  carte: { title: "Carte & Wallet", description: "L'apparence de la carte, sa bannière et son ajout dans Apple et Google Wallet." },
  formulaire: { title: "Page d'inscription", description: "Les textes, l'image et les champs de votre page, et le QR code à imprimer." },
};

// Le kit place ce contenu dans un paragraphe : uniquement des éléments en ligne.
const loading = <span className="block py-16 text-center text-[14px] text-nina-muted">Chargement…</span>;

/** Session de la Fidélité du compte connecté (cookie posé par le serveur), relue à chaque connexion. */
function useLoyaltySession(): LoyaltySession | null {
  const [session, setSession] = useState<LoyaltySession | null>(null);
  useEffect(() => {
    let active = true;
    void openLoyaltySession().then((s) => active && setSession(s));
    return () => {
      active = false;
    };
  }, []);
  return session;
}

function LoyaltyShell({ title, description, children, tillOnly = false }: { title: string; description: string; children: React.ReactNode; tillOnly?: boolean }) {
  const session = useLoyaltySession();
  const billing = useBillingAccess();

  if (!session)
    return (
      <NinaPage>
        <div className="flex items-center justify-center gap-2 py-16 text-[14px] text-nina-muted">
          <Spinner size="sm" />
          Chargement…
        </div>
      </NinaPage>
    );
  if (session.status === "blocked") return <TrialExpiredGate endedAt={billing.snapshot?.currentPeriodEnd ?? null} />;
  // Les utilisateurs secondaires n'ont que la caisse.
  if (session.status === "ready" && session.role === "staff" && !tillOnly) return <Navigate to={LOYALTY_TILL_PATH} replace />;

  return (
    <NinaPage className="nina-loyalty">
      <PageHeader eyebrow="Fidélité" title={title} description={description} />
      {session.status === "error" ? (
        <Card>
          <p className="rounded-[18px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{session.message}</p>
        </Card>
      ) : (
        children
      )}
    </NinaPage>
  );
}

/** Une section de l'onglet Fidélité (Tableau de bord, Membres, Programme, Carte & Wallet, Page d'inscription). */
export function FideliteSection({ section }: { section: Section }): JSX.Element {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { title, description } = SECTIONS[section];
  return (
    <LoyaltyShell title={title} description={description}>
      <LoyaltyAdminApp api={LOYALTY_API} tab={section} paths={loyaltyPaths} navigate={navigate} search={search} header={false} tabs={false} loading={loading} />
    </LoyaltyShell>
  );
}

/** Caisse : scanner ou taper une carte, ajouter un achat, remettre une récompense (ouverte aux utilisateurs secondaires). */
export function FideliteCaisse(): JSX.Element {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <LoyaltyShell title="Caisse" description="Scannez ou tapez le n° de carte du client pour ajouter un achat ou remettre une récompense." tillOnly>
      <LoyaltyTillApp api={LOYALTY_API} paths={loyaltyPaths} navigate={navigate} search={search} title={false} loading={loading} />
    </LoyaltyShell>
  );
}

/** Page publique d'inscription d'un commerce : /f/:slug. */
export function FideliteInscription(): JSX.Element {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <div className="nina-scope nina-loyalty-public min-h-screen bg-nina-bg">
      <LoyaltySignupApp api={LOYALTY_API} shop={slug} navigate={navigate} search={search} loading={loading} />
    </div>
  );
}

/** Carte d'un membre : /f/:slug/carte/:card. */
export function FideliteCarte(): JSX.Element {
  const { slug = "", card = "" } = useParams();
  const { search } = useLocation();
  return (
    <div className="nina-scope nina-loyalty-public min-h-screen bg-nina-bg">
      <LoyaltyCardApp api={LOYALTY_API} shop={slug} card={card} search={search} loading={loading} />
    </div>
  );
}
