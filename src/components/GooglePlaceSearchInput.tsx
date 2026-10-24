import { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL } from "../lib/apiClient";
import { ninaInputClasses } from "./nina/Field";

export type GooglePlaceSearchResult = {
  placeId: string;
  name: string;
  address: string | null;
};

type Props = {
  id: string;
  label: string;
  placeholder: string;
  placeId: string;
  onPlaceIdChange: (placeId: string, address?: string | null) => void;
  disabled?: boolean;
};

type ApiResponse = GooglePlaceSearchResult[];

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function GooglePlaceSearchInput({
  id,
  label,
  placeholder,
  placeId,
  onPlaceIdChange,
  disabled = false,
}: Props): JSX.Element {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GooglePlaceSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const lastRequestId = useRef(0);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Texte affiché après un choix : il ne relance pas de recherche (sinon la liste se rouvre). */
  const selectedQueryRef = useRef<string | null>(null);

  const resolvedPlaceIdLabel = useMemo(() => {
    const trimmed = safeTrim(placeId);
    return trimmed ? trimmed : "—";
  }, [placeId]);

  useEffect(() => {
    const trimmed = safeTrim(query);
    if (selectedQueryRef.current !== null && query === selectedQueryRef.current) return;
    if (!trimmed || trimmed.length < 3) {
      setResults([]);
      setError(null);
      return;
    }

    const requestId = ++lastRequestId.current;
    setIsLoading(true);
    setError(null);

    const timeout = globalThis.setTimeout(() => {
      fetch(`${API_BASE_URL}/api/google-places-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      })
        .then(async (response) => {
          if (!response.ok) {
            let payload: unknown = null;
            try {
              payload = await response.json();
            } catch {
              payload = null;
            }
            const message =
              typeof payload === "object" && payload !== null && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
                ? (payload as { error: string }).error
                : `Erreur lors de la recherche (HTTP ${response.status})`;
            throw new Error(message);
          }
          return (await response.json()) as ApiResponse;
        })
        .then((data) => {
          if (requestId !== lastRequestId.current) return;
          setResults(Array.isArray(data) ? data : []);
          setIsOpen(true);
        })
        .catch((err: unknown) => {
          if (requestId !== lastRequestId.current) return;
          const message = err instanceof Error ? err.message : "Erreur lors de la recherche";
          setError(message);
          setResults([]);
          setIsOpen(true);
        })
        .finally(() => {
          if (requestId !== lastRequestId.current) return;
          setIsLoading(false);
        });
    }, 300);

    return () => globalThis.clearTimeout(timeout);
  }, [query]);

  const handleSelect = (place: GooglePlaceSearchResult) => {
    onPlaceIdChange(place.placeId, place.address);
    const label = place.address ? `${place.name} — ${place.address}` : place.name;
    selectedQueryRef.current = label;
    lastRequestId.current += 1;
    setQuery(label);
    setIsOpen(false);
    setIsLoading(false);
    setResults([]);
  };

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) globalThis.clearTimeout(blurTimeoutRef.current);
    };
  }, []);

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-2 block text-[13px] font-bold text-nina-ink">
        {label}
      </label>
      <input
        id={id}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!isOpen) setIsOpen(true);
        }}
        onFocus={() => {
          if (blurTimeoutRef.current) globalThis.clearTimeout(blurTimeoutRef.current);
          setIsOpen(true);
        }}
        onBlur={() => {
          if (blurTimeoutRef.current) globalThis.clearTimeout(blurTimeoutRef.current);
          blurTimeoutRef.current = globalThis.setTimeout(() => setIsOpen(false), 150);
        }}
        disabled={disabled}
        placeholder={placeholder}
        className={ninaInputClasses()}
        autoComplete="off"
        aria-describedby={`${id}-place-id`}
      />
      <div id={`${id}-place-id`} className="mt-1.5 break-all pl-5 text-[12px] text-nina-muted">
        PlaceId sélectionné : {resolvedPlaceIdLabel}
      </div>

      {isOpen && (isLoading || error || results.length > 0) ? (
        <div
          role="listbox"
          aria-label="Suggestions d'établissements"
          className="absolute z-20 mt-2 w-full overflow-hidden rounded-[20px] bg-nina-card p-1 ring-2 ring-nina-sand"
        >
          {isLoading ? <div className="px-4 py-2.5 text-[13px] text-nina-muted">Recherche…</div> : null}
          {error ? <div className="rounded-[16px] bg-nina-tint px-4 py-2.5 text-[13px] font-semibold text-nina-bordeaux">{error}</div> : null}
          {!isLoading && !error && results.length === 0 ? (
            <div className="px-4 py-2.5 text-[13px] text-nina-muted">Aucun résultat</div>
          ) : null}
          {!isLoading && !error
            ? results.map((place) => (
                <button
                  key={place.placeId}
                  type="button"
                  role="option"
                  className="w-full rounded-[16px] px-4 py-2.5 text-left outline-none transition-colors hover:bg-nina-field focus:bg-nina-field"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(place)}
                >
                  <div className="text-[14px] font-bold text-nina-ink">{place.name}</div>
                  {place.address ? <div className="mt-0.5 text-[12px] text-nina-muted">{place.address}</div> : null}
                </button>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );
}
