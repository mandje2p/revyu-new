"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

// Address field with place suggestions from Photon (OpenStreetMap search, free, no key):
// typing a shop name like "nomad" or a street lists matching places to pick from.

export type PlacePick = { name: string; category?: string; address: string; city: string; country: string };

type Suggestion = PlacePick & { key: string; kind: string };

type PhotonFeature = {
  properties: {
    osm_id: number;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    city?: string;
    country?: string;
  };
};

// OpenStreetMap place types mapped to the dashboard's business categories.
const CATEGORY_OF: Record<string, string> = {
  cafe: "Café",
  restaurant: "Restaurant",
  fast_food: "Restaurant",
  bar: "Bar",
  pub: "Bar",
  bakery: "Boulangerie",
  pastry: "Boulangerie",
  hairdresser: "Beauté",
  beauty: "Beauté",
  cosmetics: "Beauté",
  clothes: "Boutique",
  gift: "Boutique",
  shoes: "Boutique",
};

const KIND_LABEL: Record<string, string> = { house: "Adresse", street: "Rue", residential: "Rue", city: "Ville" };

function toSuggestion({ properties: p }: PhotonFeature): Suggestion | null {
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const line = [street, [p.postcode, p.city].filter(Boolean).join(" "), p.country].filter(Boolean).join(", ");
  if (!line) return null;
  const kind = p.osm_value ?? "";
  return {
    key: `${p.osm_id}-${kind}`,
    kind: CATEGORY_OF[kind] ?? KIND_LABEL[kind] ?? "Lieu",
    // A plain address result carries no shop name.
    name: kind === "house" ? "" : (p.name ?? ""),
    category: CATEGORY_OF[kind],
    address: line,
    city: p.city ?? "",
    country: p.country ?? "",
  };
}

export function AddressSearch({
  value,
  onChange,
  onPick,
  className,
  placeholder = "Nom du commerce ou adresse",
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (p: PlacePick) => void;
  className?: string;
  placeholder?: string;
}) {
  const [results, setResults] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  // Only search after the user types, not when a pick fills the field.
  const typed = useRef(false);
  const listId = useId();

  useEffect(() => {
    if (!typed.current || value.trim().length < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        // Bias towards France, where the shops are.
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(value)}&lang=fr&limit=6&lat=46.6&lon=2.4&zoom=5`;
        const res = await fetch(url, { signal: ctrl.signal });
        const data: { features: PhotonFeature[] } = await res.json();
        const seen = new Set<string>();
        const list = data.features
          .map(toSuggestion)
          .filter((s): s is Suggestion => !!s && !seen.has(s.name + s.address) && !!seen.add(s.name + s.address));
        setResults(list);
        setActive(0);
        setOpen(true);
      } catch {
        // Offline or aborted: keep the field usable as plain text.
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value]);

  const pick = (s: Suggestion) => {
    typed.current = false;
    setOpen(false);
    onPick(s);
  };

  const showList = open && value.trim().length >= 3;

  return (
    <div className="relative">
      <input
        className={className}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(e) => {
          typed.current = true;
          onChange(e.target.value);
          if (e.target.value.trim().length < 3) setOpen(false);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList || !results.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape") {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {showList && (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-[14px] bg-cream p-[5px] shadow-[0_18px_50px_-15px_rgba(32,30,29,0.45)] ring-1 ring-ink/10"
        >
          {results.map((s, i) => (
            <button
              key={s.key}
              type="button"
              role="option"
              aria-selected={i === active}
              // mousedown keeps focus in the input so the blur doesn't close the list first.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex w-full items-start gap-[9px] rounded-[10px] px-[9px] py-[7px] text-left", i === active && "bg-tile")}
            >
              <MapPin className="mt-[2px] size-[15px] shrink-0 text-bordeaux" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold">{s.name || s.address.split(",")[0]}</span>
                <span className="block truncate text-[11.5px] font-medium text-ink/60">
                  {s.kind} · {s.address}
                </span>
              </span>
            </button>
          ))}
          {!results.length && (
            <p className="px-[9px] py-[8px] text-[12.5px] font-medium text-ink/60">{loading ? "Recherche…" : "Aucun lieu trouvé — tapez l’adresse à la main."}</p>
          )}
          <p className="px-[9px] pt-[3px] pb-[2px] text-right text-[10px] font-medium text-ink/40">© OpenStreetMap</p>
        </div>
      )}
    </div>
  );
}
