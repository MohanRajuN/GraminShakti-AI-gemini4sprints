/**
 * ============================================================================
 * FEATURE: Live Google Maps Platform Mandi & Cold-Chain Network Explorer
 * ============================================================================
 * Integrates Google Maps Platform via `@vis.gl/react-google-maps` using
 * strictly modern, zero-legacy APIs:
 *   - `<APIProvider>` + `<Map>` (`mapId="DEMO_MAP_ID"`, explicit height,
 *     `internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}`,
 *     `language="en"`, `region="IN"`)
 *   - `<AdvancedMarker>` + `<Pin>` + anchored `<InfoWindow>` via
 *     `useAdvancedMarkerRef`
 *   - Places API (New): `useMapsLibrary('places')` -> `Place.searchByText(...)`
 *     so ALL real-world APMC mandis, cold storages, and solar hubs displayed
 *     on the map come strictly from live Google Maps Platform responses (zero
 *     hardcoded or LLM-sourced place names/addresses/coordinates).
 *   - Routes API (New): `useMapsLibrary('routes')` -> `Route.computeRoutes(...)`
 *     to compute live cold-chain truck transit distance and travel time between
 *     two discovered facilities without client-side REST CORS failures.
 *
 * Use Cases:
 * 1. Locating nearby APMC mandis, commercial cold-storage hubs, and FPO
 *    collection centers across the active Indian district.
 * 2. Computing road transit time between a mandi yard and cold-storage site to
 *    gauge in-transit perishable heat exposure before arrival.
 * ============================================================================
 */

import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import { fetchMapsConfig } from '../services/apiClient';
import type { SupportedLanguage, TelemetrySnapshot } from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';

interface DiscoveredPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  rating?: number | null;
  googleMapsURI?: string | null;
}

interface ComputedTransitRoute {
  originName: string;
  destinationName: string;
  distanceMeters: number;
  durationLabel: string;
}

interface MandiMapViewProps {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
}

/**
 * Renders an individual `<AdvancedMarker>` with a custom `<Pin>` and anchored
 * `<InfoWindow>` managed via `useAdvancedMarkerRef`.
 *
 * @param props - Discovered place data, selection state, and action callbacks.
 * @returns AdvancedMarker + optional InfoWindow JSX element.
 */
function PlaceAdvancedMarker({
  place,
  index,
  isSelected,
  onSelect,
  onClose,
  onComputeRoute,
  canComputeRoute,
  isComputingRoute,
}: {
  place: DiscoveredPlace;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onComputeRoute: () => void;
  canComputeRoute: boolean;
  isComputingRoute: boolean;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? '#ea580c' : index === 0 ? '#0f766e' : '#1e293b'}
          borderColor="#ffffff"
          glyphColor="#ffffff"
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={270}>
          <div className="space-y-2 text-slate-900 p-0.5">
            <p className="text-xs font-bold leading-snug">{place.displayName}</p>
            <p className="text-[11px] text-slate-600 leading-snug">
              {place.formattedAddress}
            </p>
            {typeof place.rating === 'number' && (
              <p className="text-[11px] font-mono text-amber-700">
                Rating: {place.rating.toFixed(1)} / 5.0
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {canComputeRoute && (
                <button
                  type="button"
                  disabled={isComputingRoute}
                  onClick={onComputeRoute}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded cursor-pointer"
                >
                  <Navigation className="w-3 h-3" aria-hidden="true" />
                  <span>{isComputingRoute ? 'Routing...' : 'Transit Time'}</span>
                </button>
              )}
              {place.googleMapsURI && (
                <a
                  href={place.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 hover:underline"
                >
                  <span>Open in Maps</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/**
 * Inner map controller rendered inside `<APIProvider>` so it can invoke
 * `useMap()`, `useMapsLibrary('places')`, and `useMapsLibrary('routes')`.
 *
 * @param props - Active FPO telemetry snapshot.
 * @returns Interactive map, Places API (New) sidebar, and Routes API readout.
 */
function MandiMapCanvasInner({
  telemetry,
  language,
}: {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
}) {
  const copy = getUiCopy(language);
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const districtConfig =
    APP_CONFIG.maps.districtCenters[telemetry.district] ?? {
      ...APP_CONFIG.maps.defaultCenter,
      defaultQuery: `APMC mandi and cold storage in ${telemetry.district}`,
    };

  const [searchQuery, setSearchQuery] = useState<string>(districtConfig.defaultQuery);
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string>('');
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);
  const [routeSummary, setRouteSummary] = useState<ComputedTransitRoute | null>(null);
  const [routePolyline, setRoutePolyline] = useState<google.maps.Polyline | null>(null);

  // Sync default search query when operator changes FPO district preset
  useEffect(() => {
    const nextConfig = APP_CONFIG.maps.districtCenters[telemetry.district] ?? {
      ...APP_CONFIG.maps.defaultCenter,
      defaultQuery: `APMC mandi and cold storage in ${telemetry.district}`,
    };
    setSearchQuery(nextConfig.defaultQuery);
    setRouteSummary(null);
  }, [telemetry.district]);

  /**
   * Executes modern Places API (New) `Place.searchByText` so every pin on the
   * map is grounded in real Google Maps Platform place data.
   */
  const executePlaceSearch = useCallback(
    async (queryText: string) => {
      if (!placesLib || !queryText.trim()) return;

      logFunctionCall('MandiMapView.executePlaceSearch', { queryText });
      setIsSearching(true);
      setSearchError('');
      setRouteSummary(null);

      try {
        // Modern Places API (New) JS SDK — zero legacy PlacesService
        const { places: foundPlaces } = await placesLib.Place.searchByText({
          textQuery: queryText.trim(),
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'googleMapsURI',
          ],
          maxResultCount: 10,
          region: APP_CONFIG.maps.region,
          language: APP_CONFIG.maps.language,
        });

        const mapped: DiscoveredPlace[] = (foundPlaces ?? [])
          .filter((p) => Boolean(p.location))
          .map((p) => {
            const loc = p.location!;
            return {
              id: p.id,
              displayName: p.displayName ?? 'Unnamed Facility',
              formattedAddress: p.formattedAddress ?? '',
              location: {
                lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
                lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
              },
              rating: p.rating,
              googleMapsURI: p.googleMapsURI,
            };
          });

        setPlaces(mapped);
        setSelectedPlaceId(mapped[0]?.id ?? null);

        if (map && mapped.length > 0 && typeof google !== 'undefined') {
          const bounds = new google.maps.LatLngBounds();
          mapped.forEach((item) => bounds.extend(item.location));
          map.fitBounds(bounds, 64);
        }
      } catch (err) {
        setSearchError(
          err instanceof Error
            ? `Unable to search Google Maps Places: ${err.message}`
            : 'Unable to load nearby cold-storage and mandi places.'
        );
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, map]
  );

  // Trigger live Places API search once the Places library is ready or district changes
  useEffect(() => {
    if (!placesLib) return;
    void executePlaceSearch(districtConfig.defaultQuery);
  }, [placesLib, districtConfig.defaultQuery, executePlaceSearch]);

  // Clean up any active route polyline on unmount
  useEffect(() => {
    return () => {
      routePolyline?.setMap(null);
    };
  }, [routePolyline]);

  /**
   * Uses the modern Routes API JS SDK (`routesLib.Route.computeRoutes`) to
   * compute live cold-chain transit distance & duration between the primary
   * hub (`places[0]`) and a target cold-storage/mandi location.
   */
  const handleComputeColdChainRoute = async (destination: DiscoveredPlace) => {
    const origin = places[0];
    if (!origin || !routesLib || !map || origin.id === destination.id) return;

    logFunctionCall('MandiMapView.handleComputeColdChainRoute', {
      origin: origin.displayName,
      destination: destination.displayName,
    });
    setIsComputingRoute(true);
    setSearchError('');

    try {
      routePolyline?.setMap(null);

      // Modern Routes API JS SDK (never legacy DirectionsService)
      const RouteCtor = routesLib.Route as unknown as {
        computeRoutes: (req: Record<string, unknown>) => Promise<{
          routes?: Array<{
            distanceMeters?: number;
            durationMillis?: number;
            localizedValues?: { duration?: string; distance?: string };
            createPolylines?: () => google.maps.Polyline[];
          }>;
        }>;
      };

      const response = await RouteCtor.computeRoutes({
        origin: origin.location,
        destination: destination.location,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
      });

      const primary = response.routes?.[0];
      if (!primary) {
        setSearchError('No driving route found between the selected facilities.');
        return;
      }

      if (typeof primary.createPolylines === 'function') {
        const lines = primary.createPolylines();
        if (lines[0]) {
          lines[0].setOptions({
            strokeColor: '#0f766e',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          lines[0].setMap(map);
          setRoutePolyline(lines[0]);
        }
      }

      const durationMin = primary.durationMillis
        ? Math.max(1, Math.round(primary.durationMillis / 60000))
        : 0;
      setRouteSummary({
        originName: origin.displayName,
        destinationName: destination.displayName,
        distanceMeters: primary.distanceMeters ?? 0,
        durationLabel:
          primary.localizedValues?.duration || `${durationMin} min`,
      });
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? `Unable to compute cold-chain route: ${err.message}`
          : 'Unable to compute route. Please check network or API enablement.'
      );
    } finally {
      setIsComputingRoute(false);
    }
  };

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div
        role="alert"
        className="p-5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-3"
      >
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
        <p>
          Unable to load Google Maps Platform. Please verify that the Maps JavaScript API, Places API (New), and Routes API are enabled on your Google Cloud project.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search Bar & Quick Sector Queries */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executePlaceSearch(searchQuery);
        }}
        className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <label htmlFor="mandi-map-search-input" className="sr-only">
            {copy.map.searchPlaceholder}
          </label>
          <input
            id="mandi-map-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.map.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={isSearching || !placesLib}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-slate-400 rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{copy.map.searchButton}</span>
          </button>

          {[
            { label: 'APMC Mandis', query: `APMC mandi market in ${telemetry.district}` },
            { label: 'Cold Storages', query: `cold storage warehouse in ${telemetry.district}` },
            { label: 'Solar Substations', query: `substation solar power in ${telemetry.district}` },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSearchQuery(preset.query);
                void executePlaceSearch(preset.query);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </form>

      {searchError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>{searchError}</span>
        </div>
      )}

      {routeSummary && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">{copy.map.transitTitle}:</strong>{' '}
              {routeSummary.originName} → {routeSummary.destinationName}
            </span>
          </div>
          <span className="font-mono font-semibold tabular-nums">
            {(routeSummary.distanceMeters / 1000).toFixed(1)} km · {routeSummary.durationLabel}
          </span>
        </div>
      )}

      {/* Map + Live Places Directory Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Google Map with explicit responsive non-zero CSS height */}
        <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="w-full h-[380px] sm:h-[480px] lg:h-[540px]" data-testid="google-maps-container">
            <GoogleMap
              defaultCenter={{ lat: districtConfig.lat, lng: districtConfig.lng }}
              defaultZoom={APP_CONFIG.maps.defaultZoom}
              mapId={APP_CONFIG.maps.defaultMapId}
              gestureHandling="greedy"
              internalUsageAttributionIds={[APP_CONFIG.maps.attributionId]}
              style={{ width: '100%', height: '100%' }}
            >
              {places.map((place, idx) => (
                <PlaceAdvancedMarker
                  key={place.id}
                  place={place}
                  index={idx}
                  isSelected={selectedPlaceId === place.id}
                  onSelect={() => {
                    logFunctionCall('MandiMapView.selectMarker', {
                      name: place.displayName,
                    });
                    setSelectedPlaceId(place.id);
                    map?.panTo(place.location);
                  }}
                  onClose={() => setSelectedPlaceId(null)}
                  canComputeRoute={idx > 0 && Boolean(routesLib)}
                  isComputingRoute={isComputingRoute}
                  onComputeRoute={() => void handleComputeColdChainRoute(place)}
                />
              ))}
            </GoogleMap>
          </div>
        </div>

        {/* Live Discovered Places List */}
        <aside
          aria-label={copy.map.discoveredTitle}
          className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 space-y-3 max-h-[540px] overflow-y-auto"
        >
          <div className="pb-2.5 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-950">
              {copy.map.discoveredTitle} ({places.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              {telemetry.district}
            </p>
          </div>

          {isSearching && (
            <div className="space-y-2.5 py-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          )}

          {!isSearching && places.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">
              No facilities matched this search query. Try searching another district or mandi term.
            </p>
          )}

          <ul className="space-y-2">
            {places.map((place, idx) => {
              const isSelected = selectedPlaceId === place.id;
              return (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlaceId(place.id);
                      map?.panTo(place.location);
                      map?.setZoom(13);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-orange-50 border-orange-300'
                        : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-950 flex items-center gap-1.5">
                        <MapPin
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-orange-600' : 'text-teal-700'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{place.displayName}</span>
                      </span>
                      {idx === 0 && (
                        <span className="text-[10px] font-mono font-semibold text-teal-800 shrink-0">
                          HUB
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {place.formattedAddress}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}

/**
 * Top-level Google Maps Platform tab view that resolves the runtime API key
 * securely and mounts `<APIProvider>`.
 *
 * @param props - Active FPO telemetry snapshot.
 * @returns Mandi & Cold-Chain Network Map workspace view.
 */
export function MandiMapView({ telemetry, language }: MandiMapViewProps) {
  const [mapsKey, setMapsKey] = useState<string>('');
  const [isLoadingConfig, setIsLoadingConfig] = useState<boolean>(true);
  const copy = getUiCopy(language);

  useEffect(() => {
    let active = true;
    fetchMapsConfig()
      .then((cfg) => {
        if (!active) return;
        const clientEnvKey =
          typeof import.meta.env.VITE_GOOGLE_MAPS_API_KEY === 'string' &&
          import.meta.env.VITE_GOOGLE_MAPS_API_KEY !== 'MY_GOOGLE_MAPS_API_KEY'
            ? import.meta.env.VITE_GOOGLE_MAPS_API_KEY.trim()
            : '';
        setMapsKey(cfg.apiKey || clientEnvKey);
      })
      .finally(() => {
        if (active) setIsLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
          {copy.map.pageTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          {copy.map.pageSubtitle} ({telemetry.district})
        </p>
      </div>

      {isLoadingConfig && (
        <div className="h-[420px] rounded-2xl bg-slate-200/70 animate-pulse flex items-center justify-center text-sm text-slate-600">
          {copy.actions.searchingWeb}
        </div>
      )}

      {!isLoadingConfig && !mapsKey && (
        <div
          role="alert"
          className="p-6 rounded-2xl bg-white border border-slate-200 text-sm text-slate-700 space-y-2"
        >
          <p className="font-semibold text-slate-950">
            Google Maps API key not yet available in runtime environment.
          </p>
          <p className="text-xs text-slate-600">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in your environment secrets to render the live interactive APMC mandi and cold-storage map.
          </p>
        </div>
      )}

      {!isLoadingConfig && mapsKey && (
        <APIProvider
          apiKey={mapsKey}
          language={language}
          region={APP_CONFIG.maps.region}
          libraries={['marker', 'places', 'routes']}
        >
          <MandiMapCanvasInner telemetry={telemetry} language={language} />
        </APIProvider>
      )}
    </div>
  );
}
