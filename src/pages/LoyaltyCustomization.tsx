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
  <div className="flex w-[86px] flex-col items-center gap-2">
    <div className="text-[11px] font-medium text-[#6b7280]">{label}</div>
    <input
      type="color"
      value={color}
      onChange={(e) => onColorChange(e.target.value)}
      className="h-20 w-14 overflow-hidden rounded-[16px] border border-gray-200 p-0"
    />
    <input
      value={text}
      onChange={(e) => onTextChange(e.target.value)}
      className="w-[86px] rounded-[12px] border border-gray-200 px-2.5 py-1.5 text-[11px] text-[#2d2d2d]"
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
    <div className="relative w-[124px] h-[124px]">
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
          width: 44,
          height: 44,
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
      />

      <div className="rounded-[28px] border border-white/70 bg-[#F4F4F4] p-4 sm:p-6">
      <div className="space-y-6">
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

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">CHOIX DU JEU</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Sélectionnez le jeu à diffuser à vos clients.
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-[18px] border border-[#d9def7] bg-white p-4">
              {games.map((game) => (
                <div key={game.id} className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="max-w-xl">
                    <div className="inline-flex rounded-full border border-[#d9def7] bg-[#eef1ff] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#3d5afe]">
                      Jeu actif
                    </div>
                    <div className="mt-3 text-[14px] font-semibold text-[#2d2d2d]">{game.title}</div>
                    <div className="mt-2 text-[12px] leading-5 text-[#6b7280]">
                      La roue de la fortune est actuellement le format diffusé à vos clients. Le branding, les couleurs
                      et le logo ci-dessous s’appliquent directement à ce jeu.
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#5d6475]">
                      <span className="rounded-full bg-[#f4f6fb] px-3 py-1">Aperçu live</span>
                      <span className="rounded-full bg-[#f4f6fb] px-3 py-1">Couleurs synchronisées</span>
                      <span className="rounded-full bg-[#f4f6fb] px-3 py-1">Logo central</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 justify-center md:justify-end">
                    <div className="rounded-[18px] bg-[#e8ecff] px-5 py-4 flex flex-col items-center justify-center">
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
                        <img src={game.image} alt={game.title} className="h-[110px] w-[128px] object-contain" />
                      )}
                      <div className="mt-2 text-[11px] font-semibold text-[#2d2d2d] text-center">{game.title}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div className="flex-1">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="text-[#2d2d2d] text-[14px] font-semibold">PERSONNALISEZ VOTRE JEU</div>
                    <div className="text-[#6b7280] text-[12px] mt-1">
                      Importez votre logo et sélectionnez vos couleurs pour créer un jeu à l’image de votre marque.
                    </div>
                  </div>
                  <Button
                    asChild
                    className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[14px] px-5 py-2 h-auto text-[12px] font-semibold shrink-0"
                  >
                    <a href={resolvePlayLink()} target="_blank" rel="noopener noreferrer">
                      Voir l’aperçu
                    </a>
                  </Button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]">
                  <div className="bg-white rounded-[18px] border border-gray-100 p-5">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Votre logo</div>
                    <div className="mt-3 border border-dashed border-[#3d5afe] rounded-[16px] min-h-[168px] flex flex-col items-center justify-center text-center px-5 py-5">
                      <input
                        ref={logoInputRef}
                        data-testid="logo-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
                            e.target.value = "";
                            return;
                          }
                          if (file.size > LOGO_MAX_SIZE_BYTES) {
                            e.target.value = "";
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            const result = reader.result;
                            if (isAllowedLogoDataUrl(result)) setLogoDataUrl(result.trim());
                          };
                          reader.readAsDataURL(file);
                          e.target.value = "";
                        }}
                      />
                      {logoDataUrl ? (
                        <img
                          src={logoDataUrl}
                          alt="Logo sélectionné"
                          className="h-24 w-24 object-contain rounded-[14px] border border-gray-100 bg-white"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                          <UploadCloudIcon className="w-5 h-5 text-[#6b7280]" />
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="mt-3 bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[12px] px-4 py-2 h-auto text-[11px]"
                      >
                        SÉLECTIONNEZ VOTRE LOGO
                      </Button>
                    </div>
                  </div>

                  <div className="bg-white rounded-[18px] border border-gray-100 p-5">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Choisissez vos couleurs</div>
                    <div className="mt-3 grid grid-cols-2 gap-4 justify-items-center sm:grid-cols-3 xl:grid-cols-5">
                      <ColorField
                        label="Segments"
                        color={segmentColor}
                        text={segmentColorText}
                        onColorChange={(next) => {
                          setSegmentColor(next);
                          setSegmentColorText(next);
                        }}
                        onTextChange={(next) => handleHexTextChange(next, setSegmentColorText, setSegmentColor)}
                      />
                      <ColorField
                        label="Perdu"
                        color={lossSegmentColor}
                        text={lossSegmentColorText}
                        onColorChange={(next) => {
                          setLossSegmentColor(next);
                          setLossSegmentColorText(next);
                        }}
                        onTextChange={(next) => handleHexTextChange(next, setLossSegmentColorText, setLossSegmentColor)}
                      />
                      <ColorField
                        label="Page"
                        color={pageTint}
                        text={pageTintText}
                        onColorChange={(next) => {
                          setPageTint(next);
                          setPageTintText(next);
                        }}
                        onTextChange={(next) => handleHexTextChange(next, setPageTintText, setPageTint)}
                      />
                      <ColorField
                        label="Ampoules"
                        color={bulbColor}
                        text={bulbColorText}
                        onColorChange={(next) => {
                          setBulbColor(next);
                          setBulbColorText(next);
                        }}
                        onTextChange={(next) => handleHexTextChange(next, setBulbColorText, setBulbColor)}
                      />
                      <ColorField
                        label="Contour"
                        color={outlineColor}
                        text={outlineColorText}
                        onColorChange={(next) => {
                          setOutlineColor(next);
                          setOutlineColorText(next);
                        }}
                        onTextChange={(next) => handleHexTextChange(next, setOutlineColorText, setOutlineColor)}
                      />
                    </div>
                    <div className="mt-3 text-[11px] leading-5 text-[#6b7280]">
                      Personnalisez votre jeu avec cinq couleurs synchronisées sur la roue, les segments perdants,
                      le fond, les ampoules et le contour.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
