import { useEffect, useMemo, useState } from "react";
import { AlertCircle, LoaderCircle, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  airportLabel,
  countryNameInFrench,
  loadAirportCatalog,
  searchAirports,
  type Airport,
  type AirportCatalog,
} from "@/lib/airport-catalog";

type Props = {
  label: string;
  value: Airport | null;
  onChange: (airport: Airport | null) => void;
};

const PAGE_SIZE = 40;

function airportTypeLabel(type: Airport["type"]): string {
  if (type === "large_airport") return "Grand";
  if (type === "medium_airport") return "Moyen";
  return "Petit";
}

export function AirportPicker({ label, value, onChange }: Props) {
  const [catalog, setCatalog] = useState<AirportCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState(value?.country ?? "");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    let active = true;
    loadAirportCatalog()
      .then((data) => {
        if (active) {
          setCatalog(data);
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : "Le catalogue d’aéroports est indisponible.",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const countries = useMemo(
    () =>
      (catalog?.countries ?? [])
        .map((country) => ({ ...country, label: countryNameInFrench(country) }))
        .sort((a, b) => a.label.localeCompare(b.label, "fr")),
    [catalog],
  );
  const countryAirports = useMemo(
    () => (catalog?.airports ?? []).filter((airport) => airport.country === countryCode),
    [catalog, countryCode],
  );
  const matches = useMemo(() => searchAirports(countryAirports, search), [countryAirports, search]);
  const shown = matches.slice(0, visibleCount);
  const selectedIsShown = value && shown.some((airport) => airport.id === value.id);

  function changeCountry(nextCode: string) {
    setCountryCode(nextCode);
    setSearch("");
    setVisibleCount(PAGE_SIZE);
    onChange(null);
  }

  function changeSearch(nextSearch: string) {
    setSearch(nextSearch);
    setVisibleCount(PAGE_SIZE);
    onChange(null);
  }

  function chooseAirport(id: string) {
    const airport = matches.find((candidate) => candidate.id === Number(id)) ?? null;
    onChange(airport);
  }

  return (
    <div className="space-y-2">
      <Label>{label} — pays</Label>
      <select
        className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        value={countryCode}
        onChange={(event) => changeCountry(event.target.value)}
        required
        aria-label={`${label} — pays`}
      >
        <option value="">Choisir un pays…</option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.label}
          </option>
        ))}
      </select>

      {countryCode && (
        <>
          <Label htmlFor={`${label}-airport-search`}>Aéroport</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              id={`${label}-airport-search`}
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Rechercher nom, ville ou code IATA/ICAO…"
              className="pl-9"
            />
          </div>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-xs"
            value={selectedIsShown ? String(value.id) : ""}
            onChange={(event) => chooseAirport(event.target.value)}
            required
            aria-label={`${label} — aéroport`}
          >
            <option value="">
              Choisir parmi {matches.length.toLocaleString("fr-FR")} résultat(s)…
            </option>
            {shown.map((airport) => (
              <option key={airport.id} value={airport.id}>
                {airport.name}
                {airport.iata
                  ? ` · IATA ${airport.iata}`
                  : airport.icao
                    ? ` · ICAO ${airport.icao}`
                    : airport.ident
                      ? ` · ID ${airport.ident}`
                      : ""}
                {airport.municipality ? ` · ${airport.municipality}` : ""}
                {` · ${airport.latitude.toFixed(5)}, ${airport.longitude.toFixed(5)}`}
                {` · ${airportTypeLabel(airport.type)}${airport.scheduled ? " · service régulier" : ""}`}
              </option>
            ))}
          </select>
          {matches.length > shown.length && (
            <button
              type="button"
              className="text-xs font-medium text-accent underline underline-offset-2"
              onClick={() =>
                setVisibleCount((count) => Math.min(count + PAGE_SIZE, matches.length))
              }
            >
              Afficher les {Math.min(PAGE_SIZE, matches.length - shown.length)} suivants
              {` (${shown.length.toLocaleString("fr-FR")} sur ${matches.length.toLocaleString("fr-FR")})`}
            </button>
          )}
          {matches.length === 0 && search.trim() && (
            <p className="text-xs text-muted-foreground">
              Aucun aéroport ne correspond à cette recherche dans ce pays.
            </p>
          )}
          {!search.trim() && countryAirports.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {countryAirports.length.toLocaleString("fr-FR")} aéroport(s) référencé(s). Recherchez
              par nom/code ou affichez les résultats suivants.
            </p>
          )}
          {value && (
            <p className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
              Coordonnées préenregistrées : {value.latitude.toFixed(6)},{" "}
              {value.longitude.toFixed(6)}
              {` · ${airportLabel(value)}`}
            </p>
          )}
        </>
      )}

      {loading && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" /> Chargement du catalogue mondial…
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="size-3.5" /> {error}
        </p>
      )}
      {catalog && (
        <p className="text-[11px] text-muted-foreground">
          Source :{" "}
          <a className="underline" href={catalog.sourceUrl} target="_blank" rel="noreferrer">
            OurAirports
          </a>
          {` · catalogue du ${catalog.generatedAt} · coordonnées de l’aéroport, pas du colis.`}
          <br />
          Données publiques sans garantie d’exactitude; vérifiez que le site accepte le fret.
        </p>
      )}
    </div>
  );
}
