import { shortestTurn } from '../models/geo';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { TRACKING } from '../data/tracking';
import type { LatLng } from '../models/geo';
import { Badge } from './Badge';
import { Icon } from './Icon';
import { LiveMap } from './LiveMap';

/** Native module: only in a development or production build, not Expo Go. Anything that fails here falls back to the schematic LiveMap. */
let ML: typeof import('@maplibre/maplibre-react-native') | null = null;
try { ML = require('@maplibre/maplibre-react-native'); } catch { ML = null; }

/** OpenFreeMap vector tiles, no key. The attribution control stays on (OSM and OpenFreeMap credit). */
const SPEC = { h: 230, style: 'https://tiles.openfreemap.org/styles/liberty', marker: 36, arrowW: 6, arrowH: 9, glideMs: 3500, fitMs: 800, pad: 48, followZoom: 15 } as const;

export interface LiveRouteMapProps {
  position: { lat: number; lng: number; recordedAt: number; heading: number | null } | null;
  destination: LatLng | null;
  stale: boolean;
  /** Current time (ms), from useRiderLocation, so the caption ages. */
  now: number;
  /** Used by the schematic fallback, 0 (shop) to 1 (your door). */
  progress: number;
  label: string;
}

type Pose = LatLng & { heading: number | null };

/** Ease the marker (position and heading) between fixes over `glideMs`, matching how often live fixes arrive. Plain coordinates in JS, since the native marker takes no animation; skipped under reduce-motion. */
function useGlide(target: Pose | null, reduced: boolean): Pose | null {
  const [p, setP] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (!target) { from.current = null; setP(null); return; }
    const a = from.current;
    if (!a || reduced) { from.current = target; setP(target); return; }
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / SPEC.glideMs);
      const heading = target.heading == null ? a.heading : a.heading == null ? target.heading : (a.heading + shortestTurn(a.heading, target.heading) * k + 360) % 360;
      const cur = { lat: a.lat + (target.lat - a.lat) * k, lng: a.lng + (target.lng - a.lng) * k, heading };
      from.current = cur;
      setP(cur);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target?.lat, target?.lng, target?.heading, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return p;
}

/** Real map (MapLibre + OpenFreeMap) with the rider and the delivery address; the camera fits both, or follows the rider when the address could not be located. */
export function LiveRouteMap(props: LiveRouteMapProps) {
  const { position, destination, stale, now, progress, label } = props;
  const { colors, space, radius, shadow } = useTheme();
  const reduced = useReducedMotion();
  const camera = useRef<any>(null);
  const [failed, setFailed] = useState(false);
  const rider = useGlide(position ? { lat: position.lat, lng: position.lng, heading: position.heading } : null, reduced);

  const plat = position?.lat, plng = position?.lng, dlat = destination?.lat, dlng = destination?.lng;
  useEffect(() => {
    const c = camera.current;
    if (!c || plat == null || plng == null) return;
    const duration = reduced ? 0 : SPEC.fitMs;
    const padding = { top: SPEC.pad, bottom: SPEC.pad, left: SPEC.pad, right: SPEC.pad };
    if (dlat != null && dlng != null) {
      c.fitBounds([Math.min(plng, dlng), Math.min(plat, dlat), Math.max(plng, dlng), Math.max(plat, dlat)], { padding, duration });
    } else c.flyTo({ center: [plng, plat], zoom: SPEC.followZoom, duration });
  }, [plat, plng, dlat, dlng, reduced]);

  if (!ML || failed) return <LiveMap progress={progress} caption={TRACKING.mapCaption} label={label} />;
  const { Map, Camera, Marker } = ML;

  const seconds = position ? Math.max(0, Math.round((now - position.recordedAt) / 1000)) : 0;
  const caption = !position || stale ? TRACKING.live.unavailable : TRACKING.live.updated(seconds);
  const pin = (icon: 'truck' | 'home', fill: 'brand' | 'ink') => (
    <View style={[{ width: SPEC.marker, height: SPEC.marker, borderRadius: radius.full, backgroundColor: colors[fill], borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadow.md]}>
      <Icon name={icon} size={18} color="onBrand" />
    </View>
  );

  /** The truck pin with a small arrow around it that points the way the rider is heading (hidden until a heading is known). */
  const riderPin = (heading: number | null) => {
    const box = SPEC.marker + SPEC.arrowH * 2;
    return (
      <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
        {heading != null ? (
          <View style={{ position: 'absolute', width: box, height: box, alignItems: 'center', transform: [{ rotate: `${heading}deg` }] }}>
            <View style={{ width: 0, height: 0, borderLeftWidth: SPEC.arrowW, borderRightWidth: SPEC.arrowW, borderBottomWidth: SPEC.arrowH, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.brand }} />
          </View>
        ) : null}
        {pin('truck', 'brand')}
      </View>
    );
  };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: SPEC.h, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
      <Map style={{ flex: 1 }} mapStyle={SPEC.style} attribution logo onDidFailLoadingMap={() => setFailed(true)}>
        <Camera ref={camera} initialViewState={destination ? { center: [destination.lng, destination.lat], zoom: SPEC.followZoom } : undefined} />
        {destination ? <Marker id="home" lngLat={[destination.lng, destination.lat]}>{pin('home', 'ink')}</Marker> : null}
        {rider ? <Marker id="rider" lngLat={[rider.lng, rider.lat]}>{riderPin(rider.heading)}</Marker> : null}
      </Map>
      <View pointerEvents="none" style={{ position: 'absolute', left: space.s1_5, top: space.s1_5 }}>
        <Badge raised>{caption}</Badge>
      </View>
    </View>
  );
}
