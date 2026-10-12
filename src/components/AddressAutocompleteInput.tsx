import { useEffect, useRef, useState } from "react";
import { MapPinIcon } from "lucide-react";
import { API_BASE_URL, getStoredToken } from "../lib/apiClient";
import { ninaInputClasses } from "./nina/Field";

type Suggestion = { placeId: string; address: string; main: string; secondary: string | null };

type Props = {
  id: string;
  value: string;
  onChange: (address: string) => void;
  placeholder?: string;
};

/** Champ d'adresse avec suggestions Google ; la saisie libre reste possible si l'adresse n'est pas proposée. */
export const AddressAutocompleteInput = ({ id, value, onChange, placeholder }: Props): JSX.Element => {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState<string | null>(null);
  const requestId = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query === null) return;
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }
    const current = ++requestId.current;
    const timer = window.setTimeout(() => {
      fetch(`${API_BASE_URL}/api/address-autocomplete`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` },
        body: JSON.stringify({ input: trimmed }),
      })
        .then((response) => (response.ok ? response.json() : []))
        .then((data: unknown) => {
          if (current !== requestId.current) return;
          const list = Array.isArray(data) ? (data as Suggestion[]) : [];
          setSuggestions(list);
          setActiveIndex(-1);
          setIsOpen(list.length > 0);
        })
        .catch(() => current === requestId.current && setIsOpen(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const select = (suggestion: Suggestion) => {
    requestId.current += 1;
    onChange(suggestion.address);
    setQuery(null);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <MapPinIcon className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-nina-bordeaux" strokeWidth={2.5} />
      <input
        id={id}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={`${id}-listbox`}
        aria-autocomplete="list"
        value={value}
        placeholder={placeholder}
        className={`${ninaInputClasses()} pl-11`}
        onChange={(event) => {
          onChange(event.target.value);
          setQuery(event.target.value);
        }}
        onFocus={() => suggestions.length > 0 && setIsOpen(true)}
        onKeyDown={(event) => {
          if (!isOpen || suggestions.length === 0) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => (index + 1) % suggestions.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
          } else if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault();
            select(suggestions[activeIndex]);
          } else if (event.key === "Escape") {
            setIsOpen(false);
          }
        }}
      />
      {isOpen ? (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-[20px] border border-nina-sand bg-white p-1.5"
          style={{ boxShadow: "0 14px 34px rgba(60, 30, 20, 0.22)" }}
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.placeId}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => {
                event.preventDefault();
                select(suggestion);
              }}
              onMouseEnter={() => setActiveIndex(index)}
              className={`flex cursor-pointer items-start gap-3 rounded-[14px] px-3.5 py-2.5 ${index === activeIndex ? "bg-nina-field" : ""}`}
            >
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-nina-bordeaux" strokeWidth={2.5} />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-nina-ink">{suggestion.main}</span>
                {suggestion.secondary ? <span className="block truncate text-[12px] text-nina-muted">{suggestion.secondary}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
