import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import QRCode from "qrcode";
import { ChevronDownIcon, DownloadIcon, PackageIcon, RefreshCwIcon } from "lucide-react";
import { Button, Card, EmptyState, KpiCard, NinaPage, PageHeader, SegmentedControl, Select, Tag } from "../components/nina";
import { useToast } from "../components/Toast";
import { FlyerVisual } from "../components/flyers/FlyerVisual";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { isSuperAdminUser } from "../lib/superAdmin";
import { DASHBOARD_PATH, superAdminAccountPath } from "../lib/routes";
import { SUPPORTS, designName, type FlyerDesignId } from "../lib/flyers";
import {
  FLYER_ORDER_STATUS_LABELS,
  fetchAdminFlyerOrders,
  fetchFlyerOrderLogo,
  formatAdminDate,
  markFlyerOrdersSeen,
  updateFlyerOrderStatus,
  type AdminFlyerOrder,
  type AdminFlyerOrderStatus,
} from "../lib/adminApi";

type Filter = "all" | "new" | AdminFlyerOrderStatus;

const STATUS_TONES: Record<AdminFlyerOrderStatus, "gold" | "sand" | "sage"> = { pending: "gold", shipped: "sand", delivered: "sage" };

/** Détail d'une commande : aperçu du visuel avec le logo et le QR code du client, téléchargements. */
const OrderDetail = ({ order }: { order: AdminFlyerOrder }) => {
  const [logo, setLogo] = useState<string | null>(null);
  const [qr, setQr] = useState<{ plain: string; engraved: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (order.has_logo) fetchFlyerOrderLogo(order.id).then((value) => !cancelled && setLogo(value)).catch(() => null);
    if (order.play_url) {
      Promise.all([
        QRCode.toDataURL(order.play_url, { margin: 0, width: 600, color: { dark: "#1f1d1c", light: "#ffffff" } }),
        QRCode.toDataURL(order.play_url, { margin: 0, width: 600, color: { dark: "#2f3235", light: "#00000000" } }),
      ])
        .then(([plain, engraved]) => !cancelled && setQr({ plain, engraved }))
        .catch(() => null);
    }
    return () => {
      cancelled = true;
    };
  }, [order]);

  const download = (dataUrl: string, name: string) => {
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = name;
    anchor.click();
  };
  const isWide = order.design === "interior_landscape" || order.design === "exterior_landscape";

  return (
    <div className="mt-4 grid gap-5 rounded-[20px] bg-nina-card p-5 md:grid-cols-[minmax(0,260px)_1fr]">
      <div className={isWide ? "w-full" : "mx-auto w-[75%]"}>
        <FlyerVisual
          design={order.design as FlyerDesignId}
          logoDataUrl={logo}
          qrDataUrl={qr?.plain ?? null}
          engravedQrDataUrl={qr?.engraved ?? null}
          businessName={order.business_name}
        />
      </div>
      <div className="flex flex-col gap-2 text-[14px]">
        <div>
          <span className="text-nina-muted">Livraison : </span>
          <span className="font-bold">{order.delivery_address}</span>
        </div>
        <div>
          <span className="text-nina-muted">Téléphone : </span>
          <span className="font-bold">{order.contact_phone || "—"}</span>
        </div>
        <div className="break-all">
          <span className="text-nina-muted">Lien du QR code : </span>
          {order.play_url ? (
            <a href={order.play_url} target="_blank" rel="noopener noreferrer" className="font-bold text-nina-bordeaux underline">
              {order.play_url}
            </a>
          ) : (
            "—"
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={!logo} onClick={() => logo && download(logo, `logo-${order.id.slice(0, 8)}.png`)}>
            <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
            {order.has_logo ? "Logo" : "Pas de logo"}
          </Button>
          <Button size="sm" variant="secondary" disabled={!qr} onClick={() => qr && download(qr.plain, `qr-${order.id.slice(0, 8)}.png`)}>
            <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
            QR code
          </Button>
        </div>
      </div>
    </div>
  );
};

/** Super admin : toutes les commandes de supports, avec suivi du statut (en production, expédiée, livrée). */
export function SuperAdminFlyers(): JSX.Element {
  const { user } = useAuth();
  const allowed = isSuperAdminUser(user);
  const reveal = useStaggeredReveal();
  const { pushToast } = useToast();
  const [orders, setOrders] = useState<AdminFlyerOrder[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(() => new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminFlyerOrders();
      setOrders(rows);
      // Les nouvelles commandes restent signalées pendant la visite, puis sont marquées comme vues.
      const unseen = rows.filter((order) => !order.seen_by_admin_at).map((order) => order.id);
      if (unseen.length) {
        setNewIds((current) => new Set([...current, ...unseen]));
        await markFlyerOrdersSeen().catch(() => null);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Impossible de charger les commandes");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  const counts = useMemo(
    () => ({
      new: orders.filter((order) => newIds.has(order.id)).length,
      pending: orders.filter((order) => order.status === "pending").length,
      shipped: orders.filter((order) => order.status === "shipped").length,
      delivered: orders.filter((order) => order.status === "delivered").length,
    }),
    [orders, newIds],
  );

  const visible = useMemo(
    () => orders.filter((order) => (filter === "all" ? true : filter === "new" ? newIds.has(order.id) : order.status === filter)),
    [orders, filter, newIds],
  );

  const changeStatus = async (order: AdminFlyerOrder, status: AdminFlyerOrderStatus) => {
    setSavingId(order.id);
    try {
      await updateFlyerOrderStatus(order.id, status);
      setOrders((current) =>
        current.map((row) => (row.id === order.id ? { ...row, status, status_updated_at: new Date().toISOString() } : row)),
      );
      pushToast({ tone: "success", message: `Commande de ${order.business_name ?? order.email ?? "client"} : ${FLYER_ORDER_STATUS_LABELS[status]}.` });
    } catch (saveError) {
      pushToast({ tone: "error", message: saveError instanceof Error ? saveError.message : "Mise à jour impossible" });
    } finally {
      setSavingId(null);
    }
  };

  if (!allowed) return <Navigate to={DASHBOARD_PATH} replace />;

  const rowGrid = "lg:grid lg:grid-cols-[1.3fr_1.2fr_0.7fr_0.9fr_auto] lg:items-center lg:gap-4";

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Supports physiques"
        title="Flyer"
        description="Toutes les commandes de supports des clients. Passez une commande en « Livrée » : le client voit le statut dans son espace Flyer."
        actions={
          <Button variant="secondary" onClick={() => void load()} disabled={isLoading}>
            <RefreshCwIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} strokeWidth={2.5} />
            Actualiser
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard {...reveal()} tone="bordeaux" label="Nouvelles" value={counts.new} hint="Depuis votre dernière visite" />
        <KpiCard {...reveal()} label="En production" value={counts.pending} hint="À préparer" />
        <KpiCard {...reveal()} label="Expédiées" value={counts.shipped} hint="En cours de livraison" />
        <KpiCard {...reveal()} label="Livrées" value={counts.delivered} hint="Commandes terminées" />
      </div>

      <Card {...reveal()}>
        <SegmentedControl<Filter>
          ariaLabel="Filtrer les commandes"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `Toutes · ${orders.length}` },
            { value: "new", label: `Nouvelles · ${counts.new}` },
            { value: "pending", label: "En production" },
            { value: "shipped", label: "Expédiées" },
            { value: "delivered", label: "Livrées" },
          ]}
          className="mb-5"
        />

        {error ? <div className="mb-4 rounded-[18px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</div> : null}

        {isLoading && orders.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-nina-muted">Chargement…</p>
        ) : visible.length === 0 ? (
          <EmptyState icon={<PackageIcon className="h-5 w-5" strokeWidth={2.5} />} title="Aucune commande" description="Les commandes passées depuis la page Flyer des clients apparaîtront ici." />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {visible.map((order) => (
              <li key={order.id} className="rounded-[22px] bg-nina-field p-4">
                <div className={`flex flex-col gap-3 ${rowGrid}`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[15px] font-bold">{order.business_name || order.org_name || "Établissement"}</span>
                      {newIds.has(order.id) ? <Tag tone="tint" className="bg-nina-bordeaux text-nina-card">Nouvelle</Tag> : null}
                    </div>
                    {order.user_id && order.email ? (
                      <Link to={superAdminAccountPath(order.user_id)} className="block truncate text-[13px] text-nina-muted hover:text-nina-bordeaux hover:underline">
                        {order.email}
                      </Link>
                    ) : (
                      <div className="truncate text-[13px] text-nina-muted">{order.email ?? "—"}</div>
                    )}
                    <div className="text-[12px] text-nina-muted">Commandée le {formatAdminDate(order.created_at, true)}</div>
                  </div>
                  <div className="text-[14px]">
                    <div className="font-bold">{SUPPORTS[order.support]?.title ?? order.support} · {designName(order.design)}</div>
                    <div className="text-[13px] text-nina-muted">{SUPPORTS[order.support]?.material}</div>
                  </div>
                  <div className="text-[14px]">
                    <div className="font-display text-[22px] leading-none">{order.quantity}</div>
                    <div className="text-[12px] text-nina-muted">{order.free_quantity ? `dont ${order.free_quantity} offerts` : "exemplaires"}</div>
                  </div>
                  <div className="flex flex-col items-start gap-1">
                    <Tag tone={STATUS_TONES[order.status] ?? "neutral"}>{FLYER_ORDER_STATUS_LABELS[order.status] ?? order.status}</Tag>
                    {order.status_updated_at ? <span className="text-[12px] text-nina-muted">le {formatAdminDate(order.status_updated_at)}</span> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      surface="card"
                      aria-label="Statut de la commande"
                      value={order.status}
                      disabled={savingId === order.id}
                      onChange={(event) => void changeStatus(order, event.target.value as AdminFlyerOrderStatus)}
                      className="h-10 w-[170px] text-[13px]"
                    >
                      <option value="pending">En production</option>
                      <option value="shipped">Expédiée</option>
                      <option value="delivered">Livrée</option>
                    </Select>
                    <Button
                      variant="icon"
                      aria-label={openId === order.id ? "Masquer le détail" : "Voir le détail"}
                      title={openId === order.id ? "Masquer le détail" : "Voir le détail"}
                      onClick={() => setOpenId((current) => (current === order.id ? null : order.id))}
                    >
                      <ChevronDownIcon className={`h-4 w-4 transition-transform ${openId === order.id ? "rotate-180" : ""}`} strokeWidth={2.75} />
                    </Button>
                  </div>
                </div>
                {openId === order.id ? <OrderDetail order={order} /> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </NinaPage>
  );
}
