import React, { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL } from "../lib/apiClient";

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
  onPlaceIdChange: (placeId: string) => void;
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

  const resolvedPlaceIdLabel = useMemo(() => {
    const trimmed = safeTrim(placeId);
    return trimmed ? trimmed : "—";
  }, [placeId]);

  useEffect(() => {
    const trimmed = safeTrim(query);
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
              typeof payload === "object" && payload !== null && "error" in payload && typeof (payload as any).error === "string"
                ? (payload as any).error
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
    onPlaceIdChange(place.placeId);
    setQuery(place.address ? `${place.name} — ${place.address}` : place.name);
    setIsOpen(false);
    setResults([]);
  };

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) globalThis.clearTimeout(blurTimeoutRef.current);
    };
  }, []);

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-[14px] font-medium text-[#6b7280] mb-1">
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
        className="w-full rounded-[14px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] disabled:opacity-60"
        autoComplete="off"
        aria-describedby={`${id}-place-id`}
      />
      <div id={`${id}-place-id`} className="mt-1 text-[10px] text-[#9ca3af] break-all">
        PlaceId sélectionné : {resolvedPlaceIdLabel}
      </div>

      {isOpen && (isLoading || error || results.length > 0) ? (
        <div
          role="listbox"
          aria-label="Suggestions d'établissements"
          className="absolute z-20 mt-2 w-full rounded-[14px] border border-gray-100 bg-white shadow-lg overflow-hidden"
        >
          {isLoading ? <div className="px-3 py-2 text-[12px] text-[#6b7280]">Recherche…</div> : null}
          {error ? <div className="px-3 py-2 text-[12px] text-red-700 bg-red-50">{error}</div> : null}
          {!isLoading && !error && results.length === 0 ? (
            <div className="px-3 py-2 text-[12px] text-[#6b7280]">Aucun résultat</div>
          ) : null}
          {!isLoading && !error
            ? results.map((place) => (
                <button
                  key={place.placeId}
                  type="button"
                  role="option"
                  className="w-full text-left px-3 py-2 hover:bg-[#f3f4f6] focus:bg-[#f3f4f6] outline-none bg-white border-b border-gray-100 last:border-b-0 transition-colors"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(place)}
                >
                  <div className="text-[12px] font-semibold text-[#1f2937]">{place.name}</div>
                  {place.address ? <div className="text-[11px] text-[#4b5563] mt-0.5">{place.address}</div> : null}
                </button>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );
}
