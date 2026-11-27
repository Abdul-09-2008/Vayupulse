import React, { useState, useRef, useEffect } from 'react';
import { AlertTriangle, Info, LocateFixed, MapPin, RefreshCw, Search, X } from 'lucide-react';
import { CityLocation } from '../types/airQuality';
import { CITY_PRESETS, parseCoordinatesQuery } from '../utils/aqiLogic';
import { searchLocationsByName } from '../services/airQualityService';

export interface LocationNotice {
  text: string;
  tone: 'info' | 'error';
}

interface CitySelectorBarProps {
  selectedCity: CityLocation;
  myLocationCity: CityLocation | null;
  locationSource: 'gps' | 'ip' | null;
  onSelectCity: (city: CityLocation) => void;
  onUseMyLocation: () => void;
  onDismissLocationNotice: () => void;
  isLocating: boolean;
  locationNotice: LocationNotice | null;
  isLoading: boolean;
}

export const CitySelectorBar: React.FC<CitySelectorBarProps> = ({
  selectedCity,
  myLocationCity,
  locationSource,
  onSelectCity,
  onUseMyLocation,
  onDismissLocationNotice,
  isLocating,
  locationNotice,
  isLoading,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearchError(null);
    const coords = parseCoordinatesQuery(trimmed);
    if (coords) {
      const customCoordCity: CityLocation = {
        id: `coord-${coords.latitude}-${coords.longitude}`,
        name: `Custom (${coords.latitude.toFixed(2)}°, ${coords.longitude.toFixed(2)}°)`,
        wardLabel: `Coordinates · ${coords.latitude.toFixed(4)}°N, ${coords.longitude.toFixed(4)}°E`,
        state: 'Custom Coordinates',
        latitude: coords.latitude,
        longitude: coords.longitude,
        isPreset: false,
      };
      onSelectCity(customCoordCity);
      setShowDropdown(false);
      setResults([]);
      return;
    }

    setIsSearching(true);
    setShowDropdown(true);
    try {
      const matches = await searchLocationsByName(trimmed);
      setResults(matches);
      if (matches.length === 0) {
        setSearchError('No matching city found. Try another name or "lat, lon".');
      }
    } catch {
      setSearchError('Geocoding unavailable right now. Try entering "lat, lon" coordinates.');
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const isMyLocationActive = Boolean(
    myLocationCity && selectedCity.id === myLocationCity.id
  );

  return (
    <section
      aria-label="City and locality selector"
      className="border-b border-[#E2E5E9] bg-white"
    >
      <div className="mx-auto max-w-[1280px] px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-2 lg:pb-0 lg:pr-0"
            role="group"
            aria-label="Location presets and current city"
          >
            <div className="inline-flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (myLocationCity && !isMyLocationActive) {
                    onSelectCity(myLocationCity);
                  } else {
                    onUseMyLocation();
                  }
                }}
                disabled={isLocating}
                aria-pressed={isMyLocationActive}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  myLocationCity ? 'rounded-l-md' : 'rounded-md'
                } ${
                  isMyLocationActive
                    ? 'border-[#11161C] bg-[#11161C] text-white'
                    : 'border-[#D1D5DB] bg-white text-[#11161C] hover:bg-[#F3F4F6]'
                }`}
              >
                <LocateFixed className={`h-3.5 w-3.5 ${isLocating ? 'animate-pulse' : ''}`} aria-hidden="true" />
                <span>
                  {isLocating
                    ? 'Locating...'
                    : myLocationCity
                      ? `My City (${myLocationCity.name}${locationSource === 'ip' ? ' · IP' : ''})`
                      : 'Use My Location'}
                </span>
              </button>

              {myLocationCity && (
                <button
                  type="button"
                  onClick={onUseMyLocation}
                  disabled={isLocating}
                  aria-label="Refresh exact GPS location"
                  title="Refresh exact GPS location"
                  className={`inline-flex items-center justify-center rounded-r-md border border-l-0 px-2 py-1.5 text-xs transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    isMyLocationActive
                      ? 'border-[#11161C] bg-[#1E293B] text-white hover:bg-[#334155]'
                      : 'border-[#D1D5DB] bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C]'
                  }`}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              )}
            </div>

            <span className="mx-1 h-4 w-px bg-[#E2E5E9] shrink-0" aria-hidden="true" />

            {CITY_PRESETS.map((city) => {
              const isActive = selectedCity.id === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => onSelectCity(city)}
                  aria-pressed={isActive}
                  disabled={isLoading && isActive}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    isActive
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#F1F3F5] text-[#374151] hover:bg-[#E5E7EB] hover:text-[#11161C]'
                  }`}
                >
                  {city.name}
                </button>
              );
            })}
          </div>

          <div ref={containerRef} className="relative w-full lg:w-76 shrink-0">
          <form onSubmit={handleLookupSubmit} className="flex items-center gap-2">
            <label htmlFor="city-lookup-input" className="sr-only">
              Search city or enter latitude, longitude
            </label>
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]"
                aria-hidden="true"
              />
              <input
                id="city-lookup-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="City or lat, lon (e.g. Pune or 18.52, 73.85)"
                className="w-full rounded-md border border-[#D1D5DB] bg-[#F9FAFB] py-1.5 pl-8 pr-7 text-xs text-[#11161C] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setSearchError(null);
                    setShowDropdown(false);
                  }}
                  aria-label="Clear location search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#11161C]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#11161C] hover:bg-[#F3F4F6] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isSearching ? 'Searching...' : 'Lookup'}
            </button>
          </form>

          {showDropdown && (results.length > 0 || searchError) && (
            <div className="absolute right-0 top-full z-40 mt-1.5 w-full rounded-lg border border-[#E2E5E9] bg-white py-1 shadow-lg">
              {searchError && (
                <p className="px-3 py-2 text-xs text-[#B91C1C]">{searchError}</p>
              )}
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectCity(item);
                    setShowDropdown(false);
                    setQuery(item.name);
                  }}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-[#F3F4F6] transition-colors"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B5563]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-medium text-[#11161C] truncate">{item.name}</div>
                    <div className="text-[11px] text-[#6B7280] truncate">
                      {item.wardLabel} · {item.latitude.toFixed(2)}°, {item.longitude.toFixed(2)}°
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {locationNotice && (
        <div
          role={locationNotice.tone === 'error' ? 'alert' : 'status'}
          className={`mt-2 flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-xs font-medium ${
            locationNotice.tone === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {locationNotice.tone === 'error' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
            )}
            <span>{locationNotice.text}</span>
          </span>
          <button
            type="button"
            onClick={onDismissLocationNotice}
            aria-label="Dismiss location notice"
            className="shrink-0 rounded p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  </section>
  );
};
