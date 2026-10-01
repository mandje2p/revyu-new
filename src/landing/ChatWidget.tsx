import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpIcon, SparklesIcon, XIcon } from "lucide-react";
import { API_BASE_URL } from "../lib/apiClient";
import { chatbot, faq, landingLinks } from "./content";

type Turn = { role: "user" | "assistant"; text: string };

const STORAGE_KEY = "revyu.landingChat.v1";
const TEASER_DELAY_MS = 3500;

/** Lit la conversation gardée pour l'onglet en cours (best effort). */
function loadTurns(): Turn[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Turn[]) : null;
    return Array.isArray(parsed) && parsed.length ? parsed : [{ role: "assistant", text: chatbot.greeting }];
  } catch {
    return [{ role: "assistant", text: chatbot.greeting }];
  }
}

/** Réponse locale (sans IA) : meilleure question de la FAQ par mots communs. */
function localAnswer(question: string): string {
  const words = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3);
  const asked = new Set(words(question));
  const knowledge = [...faq.items, ...chatbot.extraAnswers];
  let best: { score: number; answer: string } = { score: 0, answer: "" };
  for (const item of knowledge) {
    const score = words(`${item.q} ${item.a}`).filter((w) => asked.has(w)).length;
    if (score > best.score) best = { score, answer: item.a };
  }
  return best.score > 0 ? `${best.answer} ${chatbot.localFollowUp}` : chatbot.localFallback;
}

/** Transforme les URL du texte en liens cliquables. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+[^\s).,!?;:])/g);
  return (
    <>
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a key={index} href={part} className="font-bold underline underline-offset-2">
            {part.replace(/^https?:\/\//, "")}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

/** Formulaire de contact (mode sans IA, ou demande explicite de rappel). */
function LeadForm({ transcript, onDone }: { transcript: string; onDone: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [business, setBusiness] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  return (
    <form
      className="flex flex-col gap-2 rounded-[20px] bg-nina-field p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setStatus("sending");
        try {
          const response = await fetch(`${API_BASE_URL}/api/chat/lead`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, business, transcript, need: "Demande de rappel depuis l'assistant" }),
          });
          if (!response.ok) throw new Error();
          onDone(email);
        } catch {
          setStatus("error");
        }
      }}
    >
      <div className="text-[13px] font-bold text-nina-ink">{chatbot.leadFormTitle}</div>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="vous@exemple.com"
        aria-label="Adresse e-mail"
        className="h-10 rounded-full bg-nina-card px-4 text-[14px] font-semibold outline-none placeholder:text-nina-muted focus:ring-2 focus:ring-nina-bordeaux"
      />
      <input
        value={business}
        onChange={(e) => setBusiness(e.target.value)}
        placeholder="Nom de votre établissement"
        aria-label="Établissement"
        className="h-10 rounded-full bg-nina-card px-4 text-[14px] font-semibold outline-none placeholder:text-nina-muted focus:ring-2 focus:ring-nina-bordeaux"
      />
      <button
        type="submit"
        disabled={status === "sending"}
        className="h-10 rounded-full bg-nina-bordeaux text-[14px] font-bold text-nina-card transition-colors hover:bg-nina-bordeaux-hover disabled:opacity-60"
      >
        {status === "sending" ? "Envoi…" : "Être recontacté"}
      </button>
      {status === "error" ? <p className="m-0 text-[12px] font-semibold text-nina-bordeaux">Impossible d'envoyer pour le moment, réessayez.</p> : null}
    </form>
  );
}

/**
 * Assistante de la landing : bulle animée (tête de Nina) en bas à droite qui ouvre un chat.
 * Répond via Claude (`POST /api/chat`) et récupère un lead ; sans IA disponible, bascule sur la FAQ
 * intégrée et un formulaire de contact.
 */
export const ChatWidget = (): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>(loadTurns);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(true);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns));
    } catch {
      /* stockage indisponible : la conversation n'est simplement pas gardée */
    }
  }, [turns]);

  // Petite bulle d'accroche après quelques secondes, tant que le chat n'a jamais été ouvert.
  useEffect(() => {
    if (turns.length > 1) return;
    const timer = window.setTimeout(() => setShowTeaser(true), TEASER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [turns.length]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, isTyping, showLeadForm, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setShowTeaser(false);
      window.setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [isOpen]);

  const transcript = turns.map((t) => `${t.role === "user" ? "Visiteur" : "Nina"} : ${t.text}`).join("\n");

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || isTyping) return;
    const next: Turn[] = [...turns, { role: "user", text: question }];
    setTurns(next);
    setInput("");
    setIsTyping(true);

    let reply: string | null = null;
    if (aiAvailable) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Le message d'accueil (local) n'est pas envoyé : la conversation commence par le visiteur.
          body: JSON.stringify({ messages: next.slice(1), page: window.location.pathname }),
        });
        const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string; leadSaved?: boolean };
        if (response.ok && data.reply) {
          reply = data.reply;
          if (data.leadSaved) setLeadDone(true);
        } else if (response.status === 503) {
          setAiAvailable(false);
        } else if (response.status === 429 && data.error) {
          reply = data.error;
        }
      } catch {
        /* réseau : on répond avec la FAQ */
      }
    }
    if (!reply) {
      reply = localAnswer(question);
      if (!leadDone) setShowLeadForm(true);
    }
    // Petit délai minimum : la réponse « s'écrit » au lieu d'apparaître d'un coup.
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    setTurns((current) => [...current, { role: "assistant", text: reply! }]);
    setIsTyping(false);
  };

  const userTurns = turns.filter((t) => t.role === "user").length;

  return (
    <div className="nina-scope fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 font-figtree sm:bottom-6 sm:right-6">
      {isOpen ? (
        <section
          role="dialog"
          aria-label="Discuter avec Nina"
          className="chat-panel flex h-[min(600px,calc(100dvh-120px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-[28px] bg-nina-card shadow-[0_30px_70px_-20px_rgba(32,30,29,0.55)] ring-1 ring-nina-sand max-sm:h-[calc(100dvh-32px)]"
        >
          <header className="flex items-center gap-3 bg-nina-bordeaux px-4 py-3 text-nina-card">
            <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-nina-card">
              <img src="/landing/nina-head.png" alt="" className="h-9 w-auto" />
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-nina-bordeaux bg-[#7ED957]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[19px] leading-tight">Nina</div>
              <div className="text-[12px] font-semibold text-nina-tint">{chatbot.status}</div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fermer le chat"
              className="grid h-9 w-9 place-items-center rounded-full bg-nina-card/10 transition-colors hover:bg-nina-card/20"
            >
              <XIcon className="h-4 w-4" strokeWidth={2.75} />
            </button>
          </header>

          <div ref={listRef} className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4" aria-live="polite">
            {turns.map((turn, index) =>
              turn.role === "assistant" ? (
                <div key={index} className="chat-bubble flex items-end gap-2">
                  <img src="/landing/nina-head.png" alt="" className="mb-0.5 h-7 w-auto shrink-0" />
                  <p className="m-0 max-w-[85%] rounded-[20px] rounded-bl-md bg-nina-field px-4 py-2.5 text-[14px] leading-[1.5] text-nina-ink">
                    <RichText text={turn.text} />
                  </p>
                </div>
              ) : (
                <p
                  key={index}
                  className="chat-bubble m-0 max-w-[85%] self-end rounded-[20px] rounded-br-md bg-nina-bordeaux px-4 py-2.5 text-[14px] leading-[1.5] text-nina-card"
                >
                  {turn.text}
                </p>
              ),
            )}

            {isTyping ? (
              <div className="flex items-end gap-2" aria-label="Nina écrit">
                <img src="/landing/nina-head.png" alt="" className="mb-0.5 h-7 w-auto shrink-0" />
                <span className="flex gap-1 rounded-[20px] rounded-bl-md bg-nina-field px-4 py-3.5">
                  <span className="chat-dot h-2 w-2 rounded-full bg-nina-bordeaux" />
                  <span className="chat-dot h-2 w-2 rounded-full bg-nina-bordeaux [animation-delay:150ms]" />
                  <span className="chat-dot h-2 w-2 rounded-full bg-nina-bordeaux [animation-delay:300ms]" />
                </span>
              </div>
            ) : null}

            {userTurns === 0 && !isTyping ? (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {chatbot.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full bg-nina-sand px-3 py-1.5 text-[13px] font-bold text-nina-bordeaux transition-colors hover:bg-nina-sand-hover"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}

            {showLeadForm && !leadDone && !isTyping ? (
              <LeadForm
                transcript={transcript}
                onDone={(email) => {
                  setLeadDone(true);
                  setShowLeadForm(false);
                  setTurns((current) => [...current, { role: "assistant", text: chatbot.leadThanks(email) }]);
                }}
              />
            ) : null}
          </div>

          <div className="border-t border-nina-sand bg-nina-card px-3 pb-3 pt-2">
            <Link
              to={landingLinks.signup}
              className="mb-2 flex h-10 items-center justify-center gap-2 rounded-full bg-nina-sage-bg text-[13px] font-bold text-nina-sage-ink transition-colors hover:bg-[#d6dfc4]"
            >
              <SparklesIcon className="h-4 w-4" strokeWidth={2.5} />
              {chatbot.cta}
            </Link>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void send(input);
              }}
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={600}
                placeholder="Posez votre question…"
                aria-label="Votre message"
                className="h-11 min-w-0 flex-1 rounded-full bg-nina-field px-4 text-[14px] font-semibold text-nina-ink outline-none placeholder:text-nina-muted focus:ring-2 focus:ring-nina-bordeaux"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                aria-label="Envoyer"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-nina-bordeaux text-nina-card transition-colors hover:bg-nina-bordeaux-hover disabled:opacity-40"
              >
                <ArrowUpIcon className="h-5 w-5" strokeWidth={2.75} />
              </button>
            </form>
          </div>
        </section>
      ) : null}

      {!isOpen && showTeaser ? (
        <div className="chat-teaser relative max-w-[240px] rounded-[20px] rounded-br-md bg-nina-card py-3 pl-4 pr-9 text-[14px] font-bold leading-snug text-nina-ink shadow-[0_18px_40px_-18px_rgba(32,30,29,0.45)]">
          <button type="button" onClick={() => setIsOpen(true)} className="text-left">
            {chatbot.teaser}
          </button>
          <button
            type="button"
            onClick={() => setShowTeaser(false)}
            aria-label="Masquer"
            className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-nina-muted hover:bg-nina-field"
          >
            <XIcon className="h-3.5 w-3.5" strokeWidth={2.75} />
          </button>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Fermer le chat" : "Ouvrir le chat avec Nina"}
        aria-expanded={isOpen}
        className={`chat-launcher relative grid h-[72px] w-[72px] place-items-center rounded-full bg-nina-card shadow-[0_18px_40px_-14px_rgba(95,23,23,0.6)] ${isOpen ? "max-sm:hidden" : "is-idle"}`}
      >
        {!isOpen ? <span className="chat-ring absolute inset-0 rounded-full" aria-hidden="true" /> : null}
        {isOpen ? (
          <XIcon className="h-7 w-7 text-nina-bordeaux" strokeWidth={2.75} />
        ) : (
          <img src="/landing/nina-head.png" alt="" className="chat-head h-[54px] w-auto" />
        )}
        {!isOpen && userTurns === 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-nina-bg bg-nina-bordeaux text-[12px] font-bold text-nina-card">
            1
          </span>
        ) : null}
      </button>
    </div>
  );
};

export default ChatWidget;
