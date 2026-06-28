import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("public/fortune-wheel.html", () => {
  it("appelle l'API Vercel log-spin avec fallback edge (et plus play)", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('const LOG_SPIN_API_URL = "/api/log-spin"');
    expect(html).toContain("fetch(LOG_SPIN_API_URL");
    expect(html).toContain("/functions/v1/log-spin");
    expect(html).not.toContain("/functions/v1/play");
  });

  it("demande désormais la sélection du gain côté serveur avant l'animation", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("window.trackWin = trackWin;");
    expect(html).toContain("function resolveServerResultSegmentIndex(response)");
    expect(html).toContain("function animateWheelToSegment(targetIdx)");
    expect(html).toContain("serverSelect: true");
    expect(html).not.toContain("function pickTargetSegmentIndex()");
    expect(html).not.toContain("function selectWeightedIndex(weights)");
  });

  it("passe par l'API Vercel pour l'envoi SMTP du gain", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('const GAIN_EMAIL_API_URL = "/api/send-gain-email"');
    expect(html).toContain("callGainEmailApi");
    expect(html).not.toContain('"/functions/v1/issue"');
  });

  it("envoie les champs player attendus (fullName/phone)", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("fullName");
    expect(html).toContain("phone");
    expect(html).toContain("externalId");
  });

  it("n'affiche le succès qu'après une réponse API valide", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("issued && issued.ok === true && issued.redeemUrl");
    expect(html).toContain('submitBtn.textContent = "ENVOI EN COURS..."');
    expect(html).toContain("redirectToCurrentActionTarget()");
  });

  it("fallback le gameId via localStorage si absent de la query string", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('window.localStorage.getItem("revyu.games.selectedId")');
    expect(html).toContain('window.localStorage.getItem("revyu.games.v1")');
    expect(html).toContain("getGameIdFromStorage()");
  });

  it("fallback aussi les query params depuis la page parente /play", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("getParentSearch()");
    expect(html).toContain('getQueryValue(PARENT_SEARCH, "gameId")');
    expect(html).toContain('getQueryValue(PARENT_SEARCH, "sbUrl")');
    expect(html).toContain('getQueryValue(PARENT_SEARCH, "sbAnonKey")');
  });

  it("fallback la config Supabase publique depuis le localStorage quand l'URL /play est courte", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('const PUBLIC_SB_URL_STORAGE_KEY = "revyu.public.supabase.url"');
    expect(html).toContain('const PUBLIC_SB_ANON_KEY_STORAGE_KEY = "revyu.public.supabase.anonKey"');
    expect(html).toContain('const PUBLIC_RUNTIME_API_URL = "/api/public-runtime"');
    expect(html).toContain("getPublicRuntimeValueFromStorage(PUBLIC_SB_URL_STORAGE_KEY)");
    expect(html).toContain("getPublicRuntimeValueFromStorage(PUBLIC_SB_ANON_KEY_STORAGE_KEY)");
    expect(html).toContain("function readPublicSupabaseRuntime()");
    expect(html).toContain("fetch(PUBLIC_RUNTIME_API_URL");
  });

  it("consomme aussi orgConfigs et targets depuis le payload RPC public", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('var orgConfigs = payload.orgConfigs && typeof payload.orgConfigs === "object" ? payload.orgConfigs : null;');
    expect(html).toContain('var payloadTargets = payload.targets && typeof payload.targets === "object" ? payload.targets : null;');
    expect(html).toContain("payloadTargets[source]");
  });

  it("prépare aussi la langue publique du jeu depuis orgConfigs.defaultLanguage", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("const GAME_I18N = {");
    expect(html).toContain("function normalizeGameLanguage(value)");
    expect(html).toContain('var orgLanguage = typeof orgConfigs.defaultLanguage === "string" ? normalizeGameLanguage(orgConfigs.defaultLanguage) : null;');
    expect(html).toContain("if (orgLanguage) applyGameLanguage(orgLanguage);");
  });

  it("applique le nouveau habillage demandé pour la roue publique", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("<title>TOURNE &amp; GAGNE !</title>");
    expect(html).toContain('id="main-title">TOURNE &amp; GAGNE !</div>');
    expect(html).not.toContain('class="sub-label"');
    expect(html).toContain("color: var(--wheel-outline-color, #1a4bcc);");
    expect(html).toContain("color: #fff;");
    expect(html).not.toContain('class="banner"');
    expect(html).toContain('logoCircle.classList.add("has-image")');
    expect(html).toContain('hub.classList.add("has-image")');
    expect(html).toContain('id="f-consent"');
    expect(html).not.toContain("Non merci, au revoir");
    expect(html).toContain("btnJouer.style.background = actionButtonBackground");
    expect(html).toContain("btnStop.style.background = actionButtonBackground");
    expect(html).not.toContain("CONFIG.gameTitle = display.gameTitle.trim()");
    expect(html).toContain("--loss-segment-color: #ffffff;");
    expect(html).toContain("var lossSegment = isHexColor(parsed.lossSegment) ? parsed.lossSegment : null;");
    expect(html).toContain("if (lossSegment) {");
    expect(html).toContain("CONFIG.lossSegment = lossSegment;");
    expect(html).toContain('segments.push({');
    expect(html).toContain("isHexColor(theme.lossSegment)");
    expect(html).toContain("const DPR = Math.max(1, window.devicePixelRatio || 1);");
    expect(html).toContain("ctx.setTransform(DPR, 0, 0, DPR, 0, 0);");
    expect(html).toContain("const fill = isWin ? CONFIG.segmentEven : CONFIG.lossSegment;");
    expect(html).not.toContain("seg.color");
    expect(html).toContain('id="ig-icon-img"');
    expect(html).toContain("function getActionButtonIconDomain(source)");
    expect(html).toContain('iconImg.setAttribute("data-platform", normalizedSource);');
    expect(html).toContain("if (lossBtn) lossBtn.textContent = CONFIG.lossSubmitText;");
    expect(html).not.toContain("if (lossBtn) lossBtn.textContent = CONFIG.winBtnText;");
    expect(html).toContain("background: linear-gradient(160deg, var(--page-tint-dark) 0%, var(--page-bg-0) 100%);");
    expect(html).toContain("border: 2px solid var(--wheel-outline-color, #1a4bcc);");
    expect(html).not.toContain("background: linear-gradient(160deg, #05020e 0%, #0e2a80 100%);");
    expect(html).toContain("color-mix(in srgb, var(--wheel-outline-color, #1a4bcc) 28%, #101010)");
    expect(html).not.toContain('hub.style.background = "#ffffff";');
    expect(html).not.toContain('id="business-name"');
    expect(html).not.toContain('id="business-address"');
    expect(html).toContain("ctx.arc(CX, CY, R * 0.31, 0, 2 * Math.PI);");
    expect(html).toContain("ctx.fillStyle = CONFIG.bgColor;");
    expect(html).toContain("--popup-button-bg");
    expect(html).toContain("--popup-button-shadow");
    expect(html).toContain("background: var(--popup-button-bg);");
    expect(html).toContain("border: 1px solid var(--popup-outline-strong);");
  });

  it("demande une confirmation avant de passer la roue en mode rapide", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("function confirmSocialAction()");
    expect(html).toContain("function requestSocialActionConfirmation()");
    expect(html).toContain("function startFastSpin()");
    expect(html).toContain('id="ov-stop"');
    expect(html).toContain("closeActionConfirmModal(true)");
    expect(html).toContain('window.addEventListener("focus", function () {');
    expect(html).toContain("handleWheelFocusReturn();");
  });

  it("redirige vers l'URL de l'action courante après succès email", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("function sanitizePublicAbsoluteUrl(value, options)");
    expect(html).toContain("function getCurrentActionTarget()");
    expect(html).toContain("function redirectToCurrentActionTarget()");
    expect(html).toContain("sanitizePublicAbsoluteUrl(CONFIG.btnInstagramUrl, { allowHttpLocalhost: true })");
    expect(html).toContain('window.open(target, "_top");');
    expect(html).toContain("window.top.location.href = target;");
    expect(html).toContain("window.location.href = target;");
  });

  it("sanitise aussi l'URL Supabase publique avant tout appel réseau", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("function sanitizeSupabaseBaseUrl(value)");
    expect(html).toContain('sanitizeSupabaseBaseUrl(getQueryValue(window.location.search, "sbUrl"))');
    expect(html).toContain('sanitizeSupabaseBaseUrl(getPublicRuntimeValueFromStorage(PUBLIC_SB_URL_STORAGE_KEY))');
  });

  it("normalise les conflits email de log-spin avant toute tentative send-gain-email", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("function normalizeLogSpinErrorMessage(message)");
    expect(html).toContain('return "Cet email a déjà été utilisé.";');
    expect(html).toContain('return "Cet email a déjà gagné.";');
    expect(html).toContain("trackWin(enrichmentPayload, { throwOnError: true })");
    expect(html).not.toContain("prizeLabel: LAST_PRIZE_LABEL");
    expect(html).not.toContain('spin: {\n                  win: true,');
  });

  it("masque aussi les erreurs techniques de send-gain-email côté UI", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("function normalizePublicApiErrorMessage(message, fallbackMessage)");
    expect(html).toContain("return getGameI18n(CONFIG.gameLanguage).logSpinFallback;");
    expect(html).toContain("getGameI18n(CONFIG.gameLanguage).sendGainFallback");
    expect(html).not.toContain('setFormError(message);');
  });

  it("affiche json.details pour les erreurs log-spin et accepte win_id en alias", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain("typeof json.details === \"string\"");
    expect(html).toContain("typeof json.win_id === \"string\"");
  });

  it("traduit 'Win not found' en message FR côté formulaire", () => {
    const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
    const html = readFileSync(filePath, "utf-8");

    expect(html).toContain('lower === "win not found"');
    expect(html).toContain('return "Gain introuvable."');
  });
});
