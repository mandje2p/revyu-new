import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { resolvePlayLink } from "../lib/playLink";
import { UploadCloudIcon } from "lucide-react";
import { loadSelectedGameSnapshot, saveThemeAndBranding, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type GameChoice = {
  id: string;
  title: string;
  image: string;
};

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
 * Affiche une mini prévisualisation statique de la roue de la fortune en noir et blanc,
 * avec un effet "fait main" cohérent avec la roue de jeu.
 *
 * Les anciennes props de couleur sont conservées pour la compatibilité d'appel, mais ignorées :
 * la prévisualisation utilise désormais un style B&W fixe.
 *
 * @param {WheelMiniPreviewProps} props Propriétés de rendu de la roue.
 * @param {string} [props.segmentColor] (ignoré, conservé pour compatibilité).
 * @param {string} [props.lossSegmentColor] (ignoré, conservé pour compatibilité).
 * @param {string} [props.pageTint] (ignoré, conservé pour compatibilité).
 * @param {string} [props.bulbColor] (ignoré, conservé pour compatibilité).
 * @param {string} [props.outlineColor] (ignoré, conservé pour compatibilité).
 * @param {string | null} [props.logoDataUrl] Logo au format Data URL ou `null`.
 * @returns {JSX.Element} Le composant de prévisualisation.
 * @example
 * <WheelMiniPreview segmentColor="#000" lossSegmentColor="#fff" pageTint="#000" bulbColor="#000" outlineColor="#000" logoDataUrl={null} />
 */
const WheelMiniPreview = (props: WheelMiniPreviewProps): JSX.Element => {
  const { logoDataUrl } = props;
  const segments = 12;
  const lossIndexes = new Set([0, 4, 8]);
  const cx = 50;
  const cy = 50;
  const rOuter = 46;
  const rInner = 22;
  const step = (Math.PI * 2) / segments;

  const dots = useMemo(() => {
    const count = 14;
    const center = 50;
    const radius = 48;
    const dotRadius = 1.4;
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

  const segmentPaths = useMemo(() => {
    const out: Array<{ d: string; loss: boolean }> = [];
    for (let i = 0; i < segments; i += 1) {
      const a0 = -Math.PI / 2 + i * step;
      const a1 = a0 + step;
      const x0o = cx + rOuter * Math.cos(a0);
      const y0o = cy + rOuter * Math.sin(a0);
      const x1o = cx + rOuter * Math.cos(a1);
      const y1o = cy + rOuter * Math.sin(a1);
      const x0i = cx + rInner * Math.cos(a1);
      const y0i = cy + rInner * Math.sin(a1);
      const x1i = cx + rInner * Math.cos(a0);
      const y1i = cy + rInner * Math.sin(a0);
      out.push({
        d: `M ${x0o} ${y0o} A ${rOuter} ${rOuter} 0 0 1 ${x1o} ${y1o} L ${x0i} ${y0i} A ${rInner} ${rInner} 0 0 0 ${x1i} ${y1i} Z`,
        loss: lossIndexes.has(i),
      });
    }
    return out;
  }, []);

  return (
    <div className="relative h-[104px] w-[104px]">
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <filter id="miniWheelSketch" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" />
          </filter>
          <pattern id="miniHatch" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#111827" strokeWidth="0.7" />
          </pattern>
        </defs>
        <g filter="url(#miniWheelSketch)">
          {segmentPaths.map((seg, idx) => (
            <path
              key={idx}
              d={seg.d}
              fill={seg.loss ? "url(#miniHatch)" : "#FFFFFF"}
              stroke="#111827"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
          ))}
          <circle cx={cx} cy={cy} r={rOuter} fill="none" stroke="#111827" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={rInner} fill="#FFFFFF" stroke="#111827" strokeWidth="1" />
          {dots.items.map((dot, index) => (
            <circle
              key={index}
              cx={dot.cx}
              cy={dot.cy}
              r={dots.dotRadius}
              fill="#FFFFFF"
              stroke="#111827"
              strokeWidth="0.5"
            />
          ))}
          <polygon
            points={`${cx},${cy - rOuter - 5} ${cx - 4},${cy - rOuter + 1} ${cx + 4},${cy - rOuter + 1}`}
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white flex items-center justify-center overflow-hidden border border-[#111827]"
        style={{ width: 32, height: 32 }}
      >
        {logoDataUrl ? (
          <img src={logoDataUrl} alt="Logo" className="w-[70%] h-[70%] object-contain" />
        ) : null}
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
  const { currentTheme } = useTheme();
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
    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(supabase, window.localStorage)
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
    if (!remoteSnapshot || !isSupabaseConfigured || !supabase || !hasLoadedStoredWheelTheme.current || !hasLoadedStoredWheelBranding.current) {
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

    const client = supabase;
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

  const games = useMemo<GameChoice[]>(
    () => [
      { id: "wheel", title: "ROUE DE LA FORTUNE", image: "/roue.png" },
    ],
    [],
  );

  const handleHexTextChange = (next: string, setText: (value: string) => void, setColor: (value: string) => void) => {
    setText(next);
    if (!isHexColor(next)) return;
    const normalized = next.trim();
    setColor(normalized);
    if (normalized !== next) setText(normalized);
  };

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Fidélité premium"
        title="Jeu & personnalisation"
        description="Retouchez le branding du jeu pour prolonger l'impact visuel du premium onboarding jusque dans l'expérience client finale."
        badge="Branding live"
        className="px-5 py-4 sm:px-6 sm:py-5"
      />

      <div className="rounded-[28px] bg-[#fdf1e5] p-4 sm:p-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Jeu & personnalisation</h2>
          </div>
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt="Logo"
              className="w-10 h-10 rounded-full object-contain bg-white border border-gray-100 shadow-sm"
            />
          ) : null}
        </div>

        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">Choix du jeu</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Sélectionnez le jeu à diffuser à vos clients.
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-[18px] border-0 border-solid border-black bg-white p-3">
              {games.map((game) => (
                <div key={game.id} className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="max-w-xl">
                    <div className="text-[13px] font-semibold text-[#2d2d2d]">{game.title}</div>
                    <div className="mt-1.5 text-[11px] leading-5 text-[#6b7280]">
                      La roue de la fortune est actuellement le format diffusé à vos clients.
                    </div>
                  </div>
                  <div className="flex shrink-0 justify-center md:justify-end">
                    <div className="flex flex-col items-center justify-center rounded-[16px] bg-[#e8ecff] px-4 py-3">
                      {game.id === "wheel" ? (
                        <WheelMiniPreview
                          segmentColor={segmentColor}
                          lossSegmentColor={lossSegmentColor}
                          pageTint={pageTint}
                          bulbColor={bulbColor}
                          outlineColor={outlineColor}
                          logoDataUrl={logoDataUrl}
                        />
                      ) : (
                        <img src={game.image} alt={game.title} className="h-[92px] w-[108px] object-contain" />
                      )}
                      <div className="mt-1.5 text-[10px] font-semibold text-[#2d2d2d] text-center">{game.title}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
