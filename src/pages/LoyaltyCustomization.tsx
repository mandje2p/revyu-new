import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { Button, Card, CardTitle, NinaPage, PageHeader, SegmentedControl, Tag, WheelSpinPreview, ninaButtonClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useToast } from "../components/Toast";
import { UploadIcon } from "lucide-react";
import { loadSelectedGameSnapshot, saveThemeAndBranding, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isDbConfigured, db } from "../lib/dbClient";

type ColorFieldProps = {
  label: string;
  color: string;
  text: string;
  onColorChange: (next: string) => void;
  onTextChange: (next: string) => void;
};

type WheelMiniPreviewProps = {
  segmentColor: string;
  lossSegmentColor: string;
  pageTint: string;
  bulbColor: string;
  outlineColor: string;
  logoDataUrl: string | null;
};

/**
 * Rend un champ couleur composé d'un color picker natif et d'une saisie hexadécimale synchronisée.
 *
 * @param {ColorFieldProps} props Métadonnées d'affichage et callbacks de synchronisation.
 * @param {string} props.label Libellé visible au-dessus du champ.
 * @param {string} props.color Couleur hexadécimale appliquée au color picker.
 * @param {string} props.text Valeur affichée dans le champ texte.
 * @param {(next: string) => void} props.onColorChange Callback déclenché à chaque sélection via le picker.
 * @param {(next: string) => void} props.onTextChange Callback déclenché à chaque saisie dans le champ texte.
 * @returns {JSX.Element} Un bloc de saisie prêt à être utilisé dans la grille des couleurs.
 * @example
 * <ColorField
 *   label="Segments"
 *   color="#ff0000"
 *   text="#ff0000"
 *   onColorChange={() => undefined}
 *   onTextChange={() => undefined}
 * />
 */
const ColorField = ({ label, color, text, onColorChange, onTextChange }: ColorFieldProps): JSX.Element => (
  <div className="flex w-[76px] flex-col items-center gap-1.5">
    <div className="text-[10px] font-medium text-[#6b7280]">{label}</div>
    <input
      type="color"
      value={color}
      onChange={(e) => onColorChange(e.target.value)}
      className="h-14 w-12 overflow-hidden rounded-[12px] border border-gray-200 p-0"
    />
    <input
      value={text}
      onChange={(e) => onTextChange(e.target.value)}
      className="w-[76px] rounded-[10px] border border-gray-200 px-2 py-1 text-[10px] text-[#2d2d2d]"
    />
  </div>
);

/**
 * Affiche une mini prévisualisation statique de la roue de la fortune, en reprenant les couleurs
 * sélectionnées et en centrant le logo (si fourni).
 *
 * @param {WheelMiniPreviewProps} props Propriétés de rendu de la roue (couleurs + logo optionnel).
 * @param {string} props.segmentColor Couleur principale des segments gagnants (CSS color, ex: `#ff0000`).
 * @param {string} props.lossSegmentColor Couleur dédiée au segment "Perdu" (CSS color, ex: `#ffffff`).
 * @param {string} props.pageTint Teinte de fond utilisée pour l'anneau extérieur et le badge logo.
 * @param {string} props.bulbColor Couleur des ampoules périphériques.
 * @param {string} props.outlineColor Couleur du contour fin de la roue.
 * @param {string | null} props.logoDataUrl Logo au format Data URL (ex: `data:image/png;base64,...`) ou `null`.
 * @returns {JSX.Element} Le composant de prévisualisation.
 * @example
 * <WheelMiniPreview
 *   segmentColor="#ff0000"
 *   lossSegmentColor="#ffffff"
 *   pageTint="#3d5afe"
 *   bulbColor="#ffca4f"
 *   outlineColor="#3d5afe"
 *   logoDataUrl={null}
 * />
 */
const WheelMiniPreview = (props: WheelMiniPreviewProps): JSX.Element => {
  const { segmentColor, lossSegmentColor, pageTint, bulbColor, outlineColor, logoDataUrl } = props;
  const gradient = useMemo(() => {
    const segments = 12;
    const step = 360 / segments;
    const stops: string[] = [];
    const lossSegmentIndexes = new Set([0, 4, 8]);

    for (let i = 0; i < segments; i += 1) {
      const from = i * step;
      const to = (i + 1) * step;
      const color = lossSegmentIndexes.has(i) ? lossSegmentColor : segmentColor;
      stops.push(`${color} ${from}deg ${to}deg`);
    }

    return `conic-gradient(from -90deg, ${stops.join(", ")})`;
  }, [lossSegmentColor, segmentColor]);

  const dots = useMemo(() => {
    const count = 14;
    const center = 50;
    const radius = 46;
    const dotRadius = 1.5;
    const items: Array<{ cx: number; cy: number }> = [];

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      items.push({
        cx: center + Math.cos(angle) * radius,
        cy: center + Math.sin(angle) * radius,
      });
    }

    return { dotRadius, items };
  }, []);

  return (
    <div className="relative h-[104px] w-[104px]">
      <div className="absolute inset-0 rounded-full" style={{ backgroundColor: pageTint }} />
      <div className="absolute inset-[6px] rounded-full" style={{ backgroundImage: gradient }} />
      <div className="absolute inset-[6px] rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${outlineColor}` }} />
      <svg className="absolute inset-[2px]" viewBox="0 0 100 100" aria-hidden="true">
        {dots.items.map((dot, index) => (
          <circle key={index} cx={dot.cx} cy={dot.cy} r={dots.dotRadius} fill={bulbColor} opacity="0.92" />
        ))}
      </svg>
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md flex items-center justify-center overflow-hidden"
        style={{
          width: 36,
          height: 36,
          border: `3px solid ${pageTint}`,
        }}
      >
        {logoDataUrl ? (
          <img src={logoDataUrl} alt="Logo" className="w-[70%] h-[70%] object-contain" />
        ) : (
          <div className="w-6 h-6 rounded-full" style={{ backgroundColor: pageTint, opacity: 0.18 }} />
        )}
      </div>
    </div>
  );
};

/**
 * Affiche une prévisualisation noir et blanc simple de la roue de la fortune.
 */
const WheelBWPreview = ({ logoDataUrl }: { logoDataUrl: string | null }): JSX.Element => {
  const gradient = useMemo(() => {
    const segments = 12;
    const step = 360 / segments;
    const stops: string[] = [];
    const lossSegmentIndexes = new Set([0, 4, 8]);

    for (let i = 0; i < segments; i += 1) {
      const from = i * step;
      const to = (i + 1) * step;
      const color = lossSegmentIndexes.has(i) ? "#FFFFFF" : "#000000";
      stops.push(`${color} ${from}deg ${to}deg`);
    }

    return `conic-gradient(from -90deg, ${stops.join(", ")})`;
  }, []);

  const dots = useMemo(() => {
    const count = 14;
    const center = 50;
    const radius = 46;
    const dotRadius = 1.5;
    const items: Array<{ cx: number; cy: number }> = [];

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      items.push({
        cx: center + Math.cos(angle) * radius,
        cy: center + Math.sin(angle) * radius,
      });
    }

    return { dotRadius, items };
  }, []);

  return (
    <div className="relative h-[104px] w-[104px]">
      <div className="absolute inset-0 rounded-full bg-gray-100" />
      <div className="absolute inset-[6px] rounded-full" style={{ backgroundImage: gradient }} />
      <div className="absolute inset-[6px] rounded-full" style={{ boxShadow: `inset 0 0 0 1px #2d2d2d` }} />
      <svg className="absolute inset-[2px]" viewBox="0 0 100 100" aria-hidden="true">
        {dots.items.map((dot, index) => (
          <circle key={index} cx={dot.cx} cy={dot.cy} r={dots.dotRadius} fill="#2d2d2d" opacity="0.6" />
        ))}
      </svg>
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md flex items-center justify-center overflow-hidden"
        style={{
          width: 36,
          height: 36,
          border: "3px solid #2d2d2d",
        }}
      >
        {logoDataUrl ? (
          <img src={logoDataUrl} alt="Logo" className="w-[70%] h-[70%] object-contain" />
        ) : (
          <div className="w-6 h-6 rounded-full bg-gray-300" />
        )}
      </div>
    </div>
  );
};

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
  const [segmentColorText, setSegmentColorText] = useState("#ff0000");
  const [lossSegmentColorText, setLossSegmentColorText] = useState("#ffffff");
  const [pageTintText, setPageTintText] = useState("#3d5afe");
  const [bulbColorText, setBulbColorText] = useState("#ffca4f");
  const [outlineColorText, setOutlineColorText] = useState("#3d5afe");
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
        setSegmentColorText(segmentCandidate);
      }
      if (lossSegmentCandidate) {
        setLossSegmentColor(lossSegmentCandidate);
        setLossSegmentColorText(lossSegmentCandidate);
      }
      if (pageCandidate) {
        setPageTint(pageCandidate);
        setPageTintText(pageCandidate);
      }
      if (bulbsCandidate) {
        setBulbColor(bulbsCandidate);
        setBulbColorText(bulbsCandidate);
      }
      if (outlineCandidate) {
        setOutlineColor(outlineCandidate);
        setOutlineColorText(outlineCandidate);
      }
    } catch (e) {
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
    } catch (e) {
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
    } catch (e) {
    } finally {
      hasLoadedStoredWheelBranding.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStoredWheelBranding.current) return;
    try {
      window.localStorage.setItem(WHEEL_BRANDING_STORAGE_KEY, JSON.stringify({ logoDataUrl }));
    } catch (e) {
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
        setSegmentColorText(snapshot.theme.segment);
        setLossSegmentColor(snapshot.theme.lossSegment);
        setLossSegmentColorText(snapshot.theme.lossSegment);
        setPageTint(snapshot.theme.page);
        setPageTintText(snapshot.theme.page);
        setBulbColor(snapshot.theme.bulbs);
        setBulbColorText(snapshot.theme.bulbs);
        setOutlineColor(snapshot.theme.outline);
        setOutlineColorText(snapshot.theme.outline);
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

  const handleHexTextChange = (next: string, setText: (value: string) => void, setColor: (value: string) => void) => {
    setText(next);
    if (!isHexColor(next)) return;
    const normalized = next.trim();
    setColor(normalized);
    if (normalized !== next) setText(normalized);
  };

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
                {logoDataUrl ? <img src={logoDataUrl} alt="Logo" className="h-full w-full object-contain" /> : "N"}
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-bold">{logoDataUrl ? "Logo actuel" : "Aucun logo"}</div>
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
