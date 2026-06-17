import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { resolvePlayLink } from "../lib/playLink";
import { UploadCloudIcon } from "lucide-react";
import { loadSelectedGameSnapshot, saveThemeAndBranding, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type GameChoice = {
  id: string;
  title: string;
  image: string;
};

type WheelMiniPreviewProps = {
  wheelColor: string;
  segmentColor: string;
  pageTint: string;
  bulbColor: string;
  outlineColor: string;
  logoDataUrl: string | null;
};

/**
 * Affiche une mini prévisualisation statique de la roue de la fortune, en reprenant les couleurs
 * sélectionnées et en centrant le logo (si fourni).
 *
 * @param {WheelMiniPreviewProps} props Propriétés de rendu de la roue (couleurs + logo optionnel).
 * @param {string} props.wheelColor Couleur des segments pairs (CSS color, ex: `#000000`).
 * @param {string} props.segmentColor Couleur des segments impairs (CSS color, ex: `#ff0000`).
 * @param {string} props.pageTint Teinte de fond utilisée pour l'anneau extérieur et le badge logo.
 * @param {string | null} props.logoDataUrl Logo au format Data URL (ex: `data:image/png;base64,...`) ou `null`.
 * @returns {JSX.Element} Le composant de prévisualisation.
 * @example
 * <WheelMiniPreview
 *   wheelColor="#000000"
 *   segmentColor="#ff0000"
 *   pageTint="#3d5afe"
 *   logoDataUrl={null}
 * />
 */
const WheelMiniPreview = (props: WheelMiniPreviewProps): JSX.Element => {
  const { wheelColor, segmentColor, pageTint, bulbColor, outlineColor, logoDataUrl } = props;
  const gradient = useMemo(() => {
    const segments = 12;
    const step = 360 / segments;
    const stops: string[] = [];

    for (let i = 0; i < segments; i += 1) {
      const from = i * step;
      const to = (i + 1) * step;
      const color = i % 2 === 0 ? wheelColor : segmentColor;
      stops.push(`${color} ${from}deg ${to}deg`);
    }

    return `conic-gradient(from -90deg, ${stops.join(", ")})`;
  }, [segmentColor, wheelColor]);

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
 * Stocke un JSON de la forme `{ wheel: "#RRGGBB", segment: "#RRGGBB", page: "#RRGGBB" }`.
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
 * Page de personnalisation fidélité : sélection du jeu et configuration visuelle (logo + 3 couleurs),
 * avec persistance (roue/segments/page + logo) dans `localStorage`.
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
  const [wheelColor, setWheelColor] = useState("#000000");
  const [segmentColor, setSegmentColor] = useState("#ff0000");
  const [pageTint, setPageTint] = useState("#3d5afe");
  const [bulbColor, setBulbColor] = useState("#ffca4f");
  const [outlineColor, setOutlineColor] = useState("#3d5afe");
  const [wheelColorText, setWheelColorText] = useState("#000000");
  const [segmentColorText, setSegmentColorText] = useState("#ff0000");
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
      const pageCandidate = isHexColor(candidate.page) ? candidate.page : wheelCandidate;
      const bulbsCandidate = isHexColor(candidate.bulbs) ? candidate.bulbs : null;
      const outlineCandidate = isHexColor(candidate.outline) ? candidate.outline : null;

      if (wheelCandidate) {
        setWheelColor(wheelCandidate);
        setWheelColorText(wheelCandidate);
      }
      if (segmentCandidate) {
        setSegmentColor(segmentCandidate);
        setSegmentColorText(segmentCandidate);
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
        JSON.stringify({ wheel: wheelColor, segment: segmentColor, page: pageTint, bulbs: bulbColor, outline: outlineColor }),
      );
    } catch (e) {
    }
  }, [wheelColor, segmentColor, pageTint, bulbColor, outlineColor]);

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
        setWheelColor(snapshot.theme.wheel);
        setWheelColorText(snapshot.theme.wheel);
        setSegmentColor(snapshot.theme.segment);
        setSegmentColorText(snapshot.theme.segment);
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
      theme: { wheel: wheelColor, segment: segmentColor, page: pageTint, bulbs: bulbColor, outline: outlineColor },
      branding: { logoDataUrl },
    });
    if (nextPayload === lastRemoteVisualPayloadRef.current) return;

    const timer = window.setTimeout(() => {
      saveThemeAndBranding(supabase, window.localStorage, remoteSnapshot, {
        theme: { wheel: wheelColor, segment: segmentColor, page: pageTint, bulbs: bulbColor, outline: outlineColor },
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
  }, [logoDataUrl, pageTint, remoteSnapshot, segmentColor, wheelColor, bulbColor, outlineColor]);

  const games = useMemo<GameChoice[]>(
    () => [
      { id: "wheel", title: "ROUE DE LA FORTUNE", image: "/roue.png" },
    ],
    [],
  );

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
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
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">CHOIX DU JEU</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Sélectionnez le jeu à diffuser à vos clients.
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col md:flex-row gap-4 justify-center">
              {games.map((game) => (
                <div key={game.id} className="w-full md:w-[220px]">
                  <div className="rounded-[18px] bg-[#e8ecff] p-4 flex flex-col items-center justify-center">
                    {game.id === "wheel" ? (
                      <WheelMiniPreview
                        wheelColor={wheelColor}
                        segmentColor={segmentColor}
                        pageTint={pageTint}
                        bulbColor={bulbColor}
                        outlineColor={outlineColor}
                        logoDataUrl={logoDataUrl}
                      />
                    ) : (
                      <img src={game.image} alt={game.title} className="w-[140px] h-[120px] object-contain" />
                    )}
                    <div className="mt-3 text-[11px] font-semibold text-[#2d2d2d] text-center">{game.title}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-4">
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

                <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-[18px] border border-gray-100 p-6">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Votre logo</div>
                    <div className="mt-4 border border-dashed border-[#3d5afe] rounded-[16px] h-[220px] flex flex-col items-center justify-center text-center px-6">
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
                          className="w-36 h-36 object-contain bg-white rounded-[14px] border border-gray-100"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                          <UploadCloudIcon className="w-5 h-5 text-[#6b7280]" />
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="mt-4 bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[12px] px-4 py-2 h-auto text-[11px]"
                      >
                        SÉLECTIONNEZ VOTRE LOGO
                      </Button>
                    </div>
                  </div>

                  <div className="bg-white rounded-[18px] border border-gray-100 p-6">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">Choisissez vos couleurs</div>
                    <div className="mt-4 flex flex-wrap items-start gap-6">
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-[11px] font-medium text-[#6b7280]">Roue</div>
                        <input
                          type="color"
                          value={wheelColor}
                          onChange={(e) => {
                            setWheelColor(e.target.value);
                            setWheelColorText(e.target.value);
                          }}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={wheelColorText}
                          onChange={(e) => {
                            const next = e.target.value;
                            setWheelColorText(next);
                            if (isHexColor(next)) {
                              const normalized = next.trim();
                              setWheelColor(normalized);
                              if (normalized !== next) setWheelColorText(normalized);
                            }
                          }}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-[11px] font-medium text-[#6b7280]">Segments</div>
                        <input
                          type="color"
                          value={segmentColor}
                          onChange={(e) => {
                            setSegmentColor(e.target.value);
                            setSegmentColorText(e.target.value);
                          }}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={segmentColorText}
                          onChange={(e) => {
                            const next = e.target.value;
                            setSegmentColorText(next);
                            if (isHexColor(next)) {
                              const normalized = next.trim();
                              setSegmentColor(normalized);
                              if (normalized !== next) setSegmentColorText(normalized);
                            }
                          }}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-[11px] font-medium text-[#6b7280]">Page</div>
                        <input
                          type="color"
                          value={pageTint}
                          onChange={(e) => {
                            setPageTint(e.target.value);
                            setPageTintText(e.target.value);
                          }}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={pageTintText}
                          onChange={(e) => {
                            const next = e.target.value;
                            setPageTintText(next);
                            if (isHexColor(next)) {
                              const normalized = next.trim();
                              setPageTint(normalized);
                              if (normalized !== next) setPageTintText(normalized);
                            }
                          }}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-[11px] font-medium text-[#6b7280]">Ampoules</div>
                        <input
                          type="color"
                          value={bulbColor}
                          onChange={(e) => {
                            setBulbColor(e.target.value);
                            setBulbColorText(e.target.value);
                          }}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={bulbColorText}
                          onChange={(e) => {
                            const next = e.target.value;
                            setBulbColorText(next);
                            if (isHexColor(next)) {
                              const normalized = next.trim();
                              setBulbColor(normalized);
                              if (normalized !== next) setBulbColorText(normalized);
                            }
                          }}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-[11px] font-medium text-[#6b7280]">Contour</div>
                        <input
                          type="color"
                          value={outlineColor}
                          onChange={(e) => {
                            setOutlineColor(e.target.value);
                            setOutlineColorText(e.target.value);
                          }}
                          className="w-16 h-28 rounded-[18px] border border-gray-200 p-0 overflow-hidden"
                        />
                        <input
                          value={outlineColorText}
                          onChange={(e) => {
                            const next = e.target.value;
                            setOutlineColorText(next);
                            if (isHexColor(next)) {
                              const normalized = next.trim();
                              setOutlineColor(normalized);
                              if (normalized !== next) setOutlineColorText(normalized);
                            }
                          }}
                          className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[11px] text-[#2d2d2d]"
                        />
                      </div>
                      <div className="text-[11px] text-[#6b7280] mt-1">
                        Personnalisez votre jeu en ajoutant jusqu’à cinq couleurs.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
