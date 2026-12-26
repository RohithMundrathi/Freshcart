import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withSpring, withTiming } from 'react-native-reanimated';
import type { LatLng } from '../models/geo';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Native module: only in a development or production build, not Expo Go. Without it this renders nothing and the screen keeps its search and "use my location" flow. */
let ML: typeof import('@maplibre/maplibre-react-native') | null = null;
try { ML = require('@maplibre/maplibre-react-native'); } catch { ML = null; }

/**
 * Map and pin geometry. OpenFreeMap "liberty" (OpenStreetMap data, no key) is the closest free style to Google Maps;
 * the pin, the tip bubble and the round locate button follow Google Maps' own controls.
 */
const SPEC = { h: 320, style: 'https://tiles.openfreemap.org/styles/liberty', zoom: 17, flyMs: 600, head: 30, dot: 10, stem: 14, stemW: 2, lift: 14, tipMax: 260, shadowW: 14, shadowH: 5 } as const;

export const MAP_PICKER_AVAILABLE = !!ML;

export interface MapPinPickerProps {
  /** Where to centre the map; changing it flies there (after "use my location" or a search pick). */
  center: LatLng | null;
  /** Called when the map comes to rest. `byUser`: the person dragged or tapped (false for flights the screen started). */
  onPick: (at: LatLng, byUser: boolean) => void;
  onLocate: () => void;
  locating?: boolean;
  /** Bubble over the pin: the address found, or a hint while looking it up. */
  tip: string;
  busy?: boolean;
  label: string;
  locateLabel: string;
}

/** Drag the map under a fixed centre pin, or tap a spot to move the pin there. The pin lifts while the map moves and drops when it rests. */
export function MapPinPicker({ center, onPick, onLocate, locating, tip, busy, label, locateLabel }: MapPinPickerProps) {
  const { colors, space, radius, shadow, size, duration } = useTheme();
  const reduced = useReducedMotion();
  const camera = useRef<any>(null);
  const [moving, setMoving] = useState(false);
  const [failed, setFailed] = useState(false);
  const gesture = useRef(false);

  const key = center ? `${center.lat.toFixed(6)},${center.lng.toFixed(6)}` : '';
  useEffect(() => {
    if (center) camera.current?.flyTo({ center: [center.lng, center.lat], zoom: SPEC.zoom, duration: reduced ? 0 : SPEC.flyMs });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const pinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : moving ? withTiming(-SPEC.lift, { duration: duration.fast }) : withSpring(0, { damping: 12, stiffness: 220 }) }],
  }));

  if (!ML || failed) return null;
  const { Map, Camera } = ML;

  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} style={{ height: SPEC.h, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
      <Map
        style={{ flex: 1 }} mapStyle={SPEC.style} attribution logo={false} touchPitch={false} touchRotate={false}
        onDidFailLoadingMap={() => setFailed(true)}
        onRegionWillChange={(e) => { setMoving(true); if (e.nativeEvent.userInteraction) gesture.current = true; }}
        onRegionDidChange={(e) => {
          setMoving(false);
          const [lng, lat] = e.nativeEvent.center;
          onPick({ lat, lng }, gesture.current);
          gesture.current = false;
        }}
        onPress={(e) => { gesture.current = true; const [lng, lat] = e.nativeEvent.lngLat; camera.current?.flyTo({ center: [lng, lat], duration: reduced ? 0 : SPEC.flyMs }); }}
      >
        <Camera ref={camera} initialViewState={center ? { center: [center.lng, center.lat], zoom: SPEC.zoom } : undefined} />
      </Map>

      {/* Centre pin: the stack's bottom edge (the ground shadow's middle) sits on the map centre; bubble and head stack above it. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: '50%', marginBottom: -SPEC.shadowH / 2, alignItems: 'center' }}>
        <View style={{ alignItems: 'center', paddingHorizontal: space.s2 }}>
          <View style={[{ maxWidth: SPEC.tipMax, backgroundColor: colors.ink, borderRadius: radius.md, paddingHorizontal: space.s1_5, paddingVertical: space.s1, marginBottom: space.s1, flexDirection: 'row', alignItems: 'center', gap: space.s1 }, shadow.md]}>
            {busy ? <ActivityIndicator size="small" color={colors.surface} /> : null}
            <Text variant="caption" color="surface" numberOfLines={2} style={{ fontFamily: FONT_FAMILY['600'], flexShrink: 1 }}>{tip}</Text>
          </View>
          <Animated.View style={[{ alignItems: 'center' }, pinStyle]}>
            <View style={[{ width: SPEC.head, height: SPEC.head, borderRadius: radius.full, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface }, shadow.md]}>
              <View style={{ width: SPEC.dot, height: SPEC.dot, borderRadius: radius.full, backgroundColor: colors.surface }} />
            </View>
            <View style={{ width: SPEC.stemW, height: SPEC.stem, backgroundColor: colors.error }} />
          </Animated.View>
          {/* Ground shadow: stays on the spot while the pin lifts, so you can see exactly where it will drop. */}
          <View style={{ width: SPEC.shadowW, height: SPEC.shadowH, borderRadius: radius.full, backgroundColor: colors.ink, opacity: 0.25 }} />
        </View>
      </View>

      <Pressable
        accessibilityRole="button" accessibilityLabel={locateLabel} onPress={onLocate} disabled={locating}
        style={({ pressed }) => [{
          position: 'absolute', right: space.s2, bottom: space.s2, width: size.controlH, height: size.controlH, borderRadius: radius.full,
          backgroundColor: pressed ? colors.surfaceSunken : colors.surface, alignItems: 'center', justifyContent: 'center',
        }, shadow.md]}
      >
        {locating ? <ActivityIndicator color={colors.info} /> : <Icon name="target" size={22} strokeWidth={2.2} color="info" />}
      </Pressable>
    </View>
  );
}
