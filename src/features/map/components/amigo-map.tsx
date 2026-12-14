import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import { forwardRef, useImperativeHandle, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { circlePolygon } from '@/features/live-location';
import { envResult } from '@/lib/env';

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  render: (selected: boolean) => ReactNode;
}

/** Zone circulaire (bulle d'un ami : position approximative). */
export interface MapArea {
  id: string;
  lat: number;
  lng: number;
  radiusM: number;
  color: string;
}

export interface AmigoMapHandle {
  flyTo(lat: number, lng: number, zoom?: number): void;
  fitBounds(bounds: [number, number, number, number]): void;
}

export interface AmigoMapProps {
  points: readonly MapPoint[];
  areas?: readonly MapArea[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  initialCenter?: { lat: number; lng: number };
}

const FALLBACK_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Carte MapLibre (open source) avec un style OpenFreeMap clair par défaut.
 * Le fournisseur de tuiles se change par configuration.
 */
export const AmigoMap = forwardRef<AmigoMapHandle, AmigoMapProps>(function AmigoMap(
  { points, areas = [], selectedId, onSelect, initialCenter },
  ref,
) {
  const areaShapes = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: areas.map((area) => ({
        type: 'Feature',
        id: area.id,
        properties: { color: area.color },
        geometry: circlePolygon(area.lat, area.lng, area.radiusM),
      })),
    }),
    [areas],
  );
  const camera = useRef<CameraRef>(null);
  // Carte toujours claire, même en thème sombre : plus lisible (choix produit).
  const style = envResult.ok ? envResult.env.mapStyleUrl : FALLBACK_STYLE;

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng, zoom = 10) =>
      camera.current?.flyTo({ center: [lng, lat], zoom, duration: 1200 }),
    fitBounds: (bounds) =>
      camera.current?.fitBounds(bounds, {
        padding: { top: 140, bottom: 220, left: 40, right: 40 },
        duration: 800,
      }),
  }));

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={style}
      logo={false}
      attribution
      compass={false}
      onPress={() => onSelect(null)}
      accessibilityLabel="Carte de vos amis">
      <Camera
        ref={camera}
        initialViewState={{
          center: initialCenter ? [initialCenter.lng, initialCenter.lat] : [2.35, 48.85],
          zoom: initialCenter ? 4 : 2,
        }}
      />
      {areas.length > 0 ? (
        <GeoJSONSource id="amigo-areas" data={areaShapes}>
          <Layer
            type="fill"
            id="amigo-areas-fill"
            paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.15 }}
          />
          <Layer
            type="line"
            id="amigo-areas-outline"
            paint={{ 'line-color': ['get', 'color'], 'line-width': 2, 'line-dasharray': [2, 2] }}
          />
        </GeoJSONSource>
      ) : null}
      {points.map((point) => (
        <Marker
          key={point.id}
          id={point.id}
          lngLat={[point.lng, point.lat]}
          anchor="center"
          selected={point.id === selectedId}
          onPress={() => onSelect(point.id)}>
          <>{point.render(point.id === selectedId)}</>
        </Marker>
      ))}
    </Map>
  );
});
