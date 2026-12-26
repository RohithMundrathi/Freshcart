import { shortestTurn } from '../models/geo';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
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
  /** The store the order leaves from (its pin shows for every step). */
  origin?: LatLng | null;
  /** Caption while no rider is expected yet (before out for delivery); otherwise the live / updated caption. */
  waiting?: string;
  stale: boolean;
  /** Current time (ms), from useRiderLocation, so the caption ages. */
  now: number;
  /** Used by the schematic fallback, 0 (shop) to 1 (your door). */
  progress: number;
  label: string;
  /** Compact map in a screen: tapping it calls this (open the full-screen map); the map itself doesn't pan then, so the page scrolls. */
  onPress?: () => void;
  pressLabel?: string;
  /** Fill the parent (the full-screen map) instead of the fixed card height. */
  fill?: boolean;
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

/** Real map (MapLibre + OpenFreeMap) with the store, the delivery address and (once out for delivery) the rider; the camera fits whatever is known. */
export function LiveRouteMap(props: LiveRouteMapProps) {
  const { position, destination, origin, waiting, stale, now, progress, label, onPress, pressLabel, fill } = props;
  const { colors, space, radius, shadow, size } = useTheme();
  const reduced = useReducedMotion();
  const camera = useRef<any>(null);
  const [failed, setFailed] = useState(false);
  const rider = useGlide(position ? { lat: position.lat, lng: position.lng, heading: position.heading } : null, reduced);

  // Fit every known point (rider, home, store); with only one, centre on it.
  const pts = [position, destination, origin].filter((x): x is LatLng => !!x);
  const key = pts.map((x) => `${x.lat.toFixed(5)},${x.lng.toFixed(5)}`).join('|');
  useEffect(() => {
    const c = camera.current;
    if (!c || pts.length === 0) return;
    const duration = reduced ? 0 : SPEC.fitMs;
    const padding = { top: SPEC.pad, bottom: SPEC.pad, left: SPEC.pad, right: SPEC.pad };
    if (pts.length === 1) { c.flyTo({ center: [pts[0].lng, pts[0].lat], zoom: SPEC.followZoom, duration }); return; }
    const lats = pts.map((x) => x.lat), lngs = pts.map((x) => x.lng);
    c.fitBounds([Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)], { padding, duration });
  }, [key, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ML || failed) return <LiveMap progress={progress} caption={TRACKING.mapCaption} label={label} />;
  const { Map, Camera, Marker } = ML;

  const seconds = position ? Math.max(0, Math.round((now - position.recordedAt) / 1000)) : 0;
  const caption = waiting ?? (!position || stale ? TRACKING.live.unavailable : TRACKING.live.updated(seconds));
  const pin = (icon: 'truck' | 'home' | 'store', fill: 'brand' | 'ink') => (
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
    <View accessible={!onPress} accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: colors.surfaceSunken, overflow: 'hidden' }, fill ? { flex: 1 } : { height: SPEC.h }]}>
      <Map style={{ flex: 1 }} mapStyle={SPEC.style} attribution logo onDidFailLoadingMap={() => setFailed(true)} dragPan={!onPress} touchZoom={!onPress} touchRotate={false} touchPitch={false}>
        <Camera ref={camera} initialViewState={pts[0] ? { center: [pts[0].lng, pts[0].lat], zoom: SPEC.followZoom } : undefined} />
        {origin ? <Marker id="store" lngLat={[origin.lng, origin.lat]}>{pin('store', 'brand')}</Marker> : null}
        {destination ? <Marker id="home" lngLat={[destination.lng, destination.lat]}>{pin('home', 'ink')}</Marker> : null}
        {rider ? <Marker id="rider" lngLat={[rider.lng, rider.lat]}>{riderPin(rider.heading)}</Marker> : null}
      </Map>
      <View pointerEvents="none" style={{ position: 'absolute', left: space.s1_5, top: space.s1_5 }}>
        <Badge raised>{caption}</Badge>
      </View>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={pressLabel ?? label} onPress={onPress} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <View style={[{ position: 'absolute', right: space.s1_5, top: space.s1_5, width: size.controlHSm, height: size.controlHSm, borderRadius: radius.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadow.md]}>
            <Icon name="expand" size={18} strokeWidth={2.2} color="ink" />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
