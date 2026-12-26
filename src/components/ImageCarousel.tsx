import React, { useRef, useState } from 'react';
import { FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { ArtName, Tint } from '../models/types';
import { useTheme } from '../theme';
import { PagerDots } from './PagerDots';
import { ProduceArt } from './ProduceArt';

/** Slide height ÷ width from the web spec (square-ish hero). */
const SPEC = { aspect: 1 } as const;

export interface CarouselSlide { art: ArtName; tint?: Tint; label: string; image?: string }

export interface ImageCarouselProps {
  slides: CarouselSlide[];
  /** Fires when the visible slide changes. */
  onIndex?: (index: number) => void;
}

/** Swipeable, snapping hero images with `radius-xl` corners and pill page dots over the bottom edge. */
export function ImageCarousel({ slides, onIndex }: ImageCarouselProps) {
  const { radius, space } = useTheme();
  const reduced = useReducedMotion();
  const list = useRef<FlatList<CarouselSlide>>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  const go = (i: number) => {
    setIndex(i); onIndex?.(i);
    list.current?.scrollToIndex({ index: i, animated: !reduced });
  };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) { setIndex(next); onIndex?.(next); }
  };

  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
      <View style={{ width: '100%', aspectRatio: SPEC.aspect }}>
        {width > 0 ? (
          <FlatList
            ref={list} data={slides} keyExtractor={(s) => s.label} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })} onMomentumScrollEnd={settle}
            renderItem={({ item }) => (
              <View style={{ width, height: '100%' }}>
                <ProduceArt art={item.art} tint={item.tint} image={item.image} label={item.label} style={{ width: '100%', height: '100%', borderRadius: 0 }} />
              </View>
            )}
          />
        ) : null}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: space.s1_5, alignItems: 'center' }}>
        <PagerDots count={slides.length} index={index} onChange={go} />
      </View>
    </View>
  );
}
