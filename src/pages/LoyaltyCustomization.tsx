import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { Button, Card, CardTitle, NinaPage, PageHeader, SegmentedControl, Tag, WheelSpinPreview, ninaButtonClasses } from "../components/nina";
import { DEFAULT_WHEEL_LOGO } from "../components/nina/WheelSpinPreview";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useToast } from "../components/Toast";
import { UploadIcon } from "lucide-react";
import { loadSelectedGameSnapshot, saveThemeAndBranding, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isDbConfigured, db } from "../lib/dbClient";

/**
 * Clé de persistance de la configuration couleur de la roue dans `localStorage`.
 *
 * Stocke un JSON de la forme
 * `{ wheel: "#RRGGBB", segment: "#RRGGBB", lossSegment: "#RRGGBB", page: "#RRGGBB", bulbs: "#RRGGBB", outline: "#RRGGBB" }`.
 *
 * @example
 * localStorage.getItem("revyu.wheelTheme.v1");
 */
const WHEEL_THEME_STORAGE_KEY = "revyu.wheelTheme.v1";

/**
 * Clé de persistance du branding (logo) dans `localStorage`.
 *
 * Stocke un JSON de la forme `{ logoDataUrl: "data:image/..." }`.
 *
 * @example
 * localStorage.getItem("revyu.wheelBranding.v1");
 */
const WHEEL_BRANDING_STORAGE_KEY = "revyu.wheelBranding.v1";

/**
 * Vérifie qu'une valeur est une couleur hexadécimale au format `#RRGGBB`.
 *
 * @param {unknown} value Valeur à valider (souvent issue de `localStorage` ou d'un champ texte).
 * @returns {value is string} `true` si `value` est une string correspondant à `#RRGGBB`, sinon `false`.
 * @example
 * isHexColor("#ff0000"); // true
 * isHexColor("red"); // false
 */
const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim());

/**
 * Taille maximale (en octets) acceptée pour l'upload d'un logo.
 *
 * @example
 * // 2 MiB
 * console.log(LOGO_MAX_SIZE_BYTES);
 */
const LOGO_MAX_SIZE_BYTES = 2 * 1024 * 1024;

/**
 * Ensemble des types MIME autorisés pour l'upload d'un logo.
 *
 * @example
 * ALLOWED_LOGO_MIME_TYPES.has("image/png"); // true
 * ALLOWED_LOGO_MIME_TYPES.has("image/svg+xml"); // false
 */
const ALLOWED_LOGO_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/**
 * Vérifie qu'une valeur est une Data URL image (logo) autorisée.
 *
 * Utilisé pour:
 * - filtrer le contenu provenant de `localStorage`
 * - sécuriser l'assignation de `img.src` après `FileReader.readAsDataURL`
 *
 * @param {unknown} value Valeur à valider (souvent issue de `localStorage` ou d'un `FileReader`).
 * @returns {value is string} `true` si `value` est une Data URL de type PNG/JPEG/WebP/GIF, sinon `false`.
 * @example
 * isAllowedLogoDataUrl("data:image/png;base64,AAAA"); // true
 * isAllowedLogoDataUrl("data:image/svg+xml;base64,AAAA"); // false
 */
const isAllowedLogoDataUrl = (value: unknown): value is string =>
  typeof value === "string" && /^data:image\/(png|jpeg|jpg|webp|gif)(;base64)?,/i.test(value.trim());

/**
 * Page de personnalisation fidélité : sélection du jeu et configuration visuelle (logo + palette roue),
 * avec persistance (roue/segments/perdu/page/ampoules/contour + logo) dans `localStorage`.
 *
 * @returns {JSX.Element} L'interface de personnalisation.
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (contexte `ThemeContext` manquant).
 * @throws {SyntaxError} Si un JSON invalide est présent dans `localStorage` (l'erreur est capturée et ignorée).
 * @throws {DOMException} Si l'accès à `localStorage` est refusé (l'erreur est capturée et ignorée).
 * @example
 * <Route path="/loyalty/customization" element={<LoyaltyCustomization />} />
 */
export const LoyaltyCustomization = (): JSX.Element => {
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
  const { pushToast } = useToast();
  const [segmentColor, setSegmentColor] = useState("#ff0000");
  const [lossSegmentColor, setLossSegmentColor] = useState("#ffffff");
  const [pageTint, setPageTint] = useState("#3d5afe");
  const [bulbColor, setBulbColor] = useState("#ffca4f");
  const [outlineColor, setOutlineColor] = useState("#3d5afe");
  const hasLoadedStoredWheelTheme = useRef(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const hasLoadedStoredWheelBranding = useRef(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);
  const lastRemoteVisualPayloadRef = useRef("");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== "object") return;
      const candidate = parsed as {
        wheel?: unknown;
        segment?: unknown;
        lossSegment?: unknown;
        page?: unknown;
        primary?: unknown;
        secondary?: unknown;
        bulbs?: unknown;
        outline?: unknown;
      };
      const wheelCandidate = isHexColor(candidate.wheel) ? candidate.wheel : isHexColor(candidate.primary) ? candidate.primary : null;
      const segmentCandidate = isHexColor(candidate.segment)
        ? candidate.segment
        : isHexColor(candidate.secondary)
          ? candidate.secondary
          : null;
      const lossSegmentCandidate = isHexColor(candidate.lossSegment) ? candidate.lossSegment : null;
      const pageCandidate = isHexColor(candidate.page) ? candidate.page : wheelCandidate;
      const bulbsCandidate = isHexColor(candidate.bulbs) ? candidate.bulbs : null;
      const outlineCandidate = isHexColor(candidate.outline) ? candidate.outline : null;

      if (segmentCandidate) {
        setSegmentColor(segmentCandidate);
      }
      if (lossSegmentCandidate) {
        setLossSegmentColor(lossSegmentCandidate);
      }
      if (pageCandidate) {
        setPageTint(pageCandidate);
      }
      if (bulbsCandidate) {
        setBulbColor(bulbsCandidate);
      }
      if (outlineCandidate) {
        setOutlineColor(outlineCandidate);
      }
    } catch {
      // Stockage local illisible : on garde les valeurs par défaut.
    } finally {
      hasLoadedStoredWheelTheme.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStoredWheelTheme.current) return;
    try {
      window.localStorage.setItem(
        WHEEL_THEME_STORAGE_KEY,
        JSON.stringify({
          wheel: bulbColor,
          segment: segmentColor,
          lossSegment: lossSegmentColor,
          page: pageTint,
          bulbs: bulbColor,
          outline: outlineColor,
        }),
      );
    } catch {
      // Stockage local indisponible : la sauvegarde serveur reste la référence.
    }
  }, [bulbColor, segmentColor, lossSegmentColor, pageTint, outlineColor]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== "object") return;
      const candidate = parsed as { logoDataUrl?: unknown };
      if (isAllowedLogoDataUrl(candidate.logoDataUrl)) {
        setLogoDataUrl(candidate.logoDataUrl.trim());
      }
    } catch {
      // Stockage local illisible : on garde les valeurs par défaut.
    } finally {
      hasLoadedStoredWheelBranding.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStoredWheelBranding.current) return;
    try {
      window.localStorage.setItem(WHEEL_BRANDING_STORAGE_KEY, JSON.stringify({ logoDataUrl }));
    } catch {
      // Stockage local indisponible : la sauvegarde serveur reste la référence.
    }
  }, [logoDataUrl]);

  useEffect(() => {
    if (!isDbConfigured || !db || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(db, window.localStorage)
      .then((snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        setSegmentColor(snapshot.theme.segment);
        setLossSegmentColor(snapshot.theme.lossSegment);
        setPageTint(snapshot.theme.page);
        setBulbColor(snapshot.theme.bulbs);
        setOutlineColor(snapshot.theme.outline);
        setLogoDataUrl(snapshot.branding.logoDataUrl);
        lastRemoteVisualPayloadRef.current = JSON.stringify({
          theme: snapshot.theme,
          branding: snapshot.branding,
        });
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!remoteSnapshot || !isDbConfigured || !db || !hasLoadedStoredWheelTheme.current || !hasLoadedStoredWheelBranding.current) {
      return;
    }

    const nextPayload = JSON.stringify({
      theme: {
        wheel: bulbColor,
        segment: segmentColor,
        lossSegment: lossSegmentColor,
        page: pageTint,
        bulbs: bulbColor,
        outline: outlineColor,
      },
      branding: { logoDataUrl },
    });
    if (nextPayload === lastRemoteVisualPayloadRef.current) return;

    const client = db;
    const timer = window.setTimeout(() => {
      saveThemeAndBranding(client, window.localStorage, remoteSnapshot, {
        theme: {
          wheel: bulbColor,
          segment: segmentColor,
          lossSegment: lossSegmentColor,
          page: pageTint,
          bulbs: bulbColor,
          outline: outlineColor,
        },
        branding: { logoDataUrl },
      })
        .then((snapshot) => {
          if (!snapshot) return;
          setRemoteSnapshot(snapshot);
          lastRemoteVisualPayloadRef.current = JSON.stringify({
            theme: snapshot.theme,
            branding: snapshot.branding,
          });
        })
        .catch(() => null);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [logoDataUrl, pageTint, remoteSnapshot, segmentColor, lossSegmentColor, bulbColor, outlineColor]);

  const handleLogoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
      event.target.value = "";
      return;
    }
    if (file.size > LOGO_MAX_SIZE_BYTES) {
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && isAllowedLogoDataUrl(result)) {
        setLogoDataUrl(result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleRemoveLogo = () => {
    setLogoDataUrl(null);
  };

  const handleSave = async () => {
    if (!isDbConfigured || !db || !remoteSnapshot) return;
    try {
      await saveThemeAndBranding(db, window.localStorage, remoteSnapshot, {
        theme: {
          wheel: bulbColor,
          segment: segmentColor,
          lossSegment: lossSegmentColor,
          page: pageTint,
          bulbs: bulbColor,
          outline: outlineColor,
        },
        branding: { logoDataUrl },
      });
      pushToast({ message: t("customization.savedSuccess"), tone: "success" });
    } catch (error) {
      pushToast({ message: t("customization.savedError"), tone: "error" });
    }
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Performance"
        title={t("customization.title")}
        description={t("customization.description")}
        actions={<Button onClick={handleSave}>{t("customization.save")}</Button>}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-7 flex items-center justify-center")}>
          <WheelSpinPreview snapshot={remoteSnapshot} logoDataUrl={logoDataUrl} />
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card {...reveal()}>
            <CardTitle>Type de jeu</CardTitle>
            <SegmentedControl
              ariaLabel="Type de jeu"
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              value="wheel"
              onChange={() => undefined}
              options={[
                { value: "wheel", label: "Roue de la fortune" },
                { value: "scratch", label: "Carte à gratter", disabled: true, badge: <Tag tone="neutral" className="bg-nina-card px-2 py-0.5 text-[11px]">Bientôt</Tag> },
              ]}
            />
          </Card>

          <Card {...reveal()}>
            <CardTitle className="mb-1">Logo</CardTitle>
            <p className="mb-5 text-[14px] text-nina-muted">{t("customization.personalizeDesc")}</p>
            <div className="flex items-center gap-4 rounded-[22px] bg-nina-field p-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-nina-card font-display text-[26px] text-nina-bordeaux">
                <img src={logoDataUrl || DEFAULT_WHEEL_LOGO} alt="Logo" className="h-full w-full object-contain" />
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-bold">{logoDataUrl ? "Logo actuel" : "Logo Nina (par défaut)"}</div>
                <div className="text-[13px] text-nina-muted">{t("customization.logoRequirements")}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <label className={`${ninaButtonClasses("primary")} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-nina-bordeaux`}>
                <UploadIcon className="h-4 w-4" strokeWidth={2.75} />
                {logoDataUrl ? "Remplacer" : "Téléverser"}
                <input
                  ref={logoInputRef}
                  id="logo-file-input"
                  data-testid="logo-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  onChange={handleLogoFileChange}
                />
              </label>
              <Button variant="secondary" onClick={handleRemoveLogo} disabled={!logoDataUrl}>
                Retirer
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </NinaPage>
  );
};
