import { Camera, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { envResult } from '@/lib/env';
import { useTheme } from '@/theme';

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  render: (selected: boolean) => ReactNode;
}

export interface AmigoMapHandle {
  flyTo(lat: number, lng: number, zoom?: number): void;
  fitBounds(bounds: [number, number, number, number]): void;
}

export interface AmigoMapProps {
  points: readonly MapPoint[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  initialCenter?: { lat: number; lng: number };
}

const FALLBACK_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Carte MapLibre (open source) avec un style OpenFreeMap par défaut, adapté au
 * thème clair/sombre. Le fournisseur de tuiles se change par configuration.
 */
export const AmigoMap = forwardRef<AmigoMapHandle, AmigoMapProps>(function AmigoMap(
  { points, selectedId, onSelect, initialCenter },
  ref,
) {
  const theme = useTheme();
  const camera = useRef<CameraRef>(null);
  const style = envResult.ok
    ? theme.scheme === 'dark'
      ? envResult.env.mapStyleUrlDark
      : envResult.env.mapStyleUrl
    : FALLBACK_STYLE;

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
