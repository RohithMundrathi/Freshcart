import React, { useEffect, useRef, useState } from 'react';
import { FlatList, View, type ListRenderItem, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export interface PagerProps<T> {
  data: T[];
  keyExtractor: (item: T) => string;
  /** Renders one page. Each page is exactly as wide as the pager. */
  renderPage: (item: T, index: number) => React.ReactElement;
  /** Zero-based current page. Changing it scrolls to that page. */
  index: number;
  /** Fires when a swipe settles on a new page. */
  onIndexChange: (index: number) => void;
  style?: StyleProp<ViewStyle>;
}

/** Full-width horizontal pages that snap and swipe. Controlled: the parent owns `index`. */
export function Pager<T>({ data, keyExtractor, renderPage, index, onIndexChange, style }: PagerProps<T>) {
  const reduced = useReducedMotion();
  const list = useRef<FlatList<T>>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (width > 0 && data.length > 0) list.current?.scrollToIndex({ index: Math.min(index, data.length - 1), animated: !reduced });
  }, [index, width, data.length, reduced]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) onIndexChange(next);
  };

  const renderItem: ListRenderItem<T> = ({ item, index: i }) => <View style={{ width }}>{renderPage(item, i)}</View>;

  return (
    <View style={[{ flex: 1 }, style]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width > 0 ? (
        <FlatList
          ref={list}
          data={data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={settle}
          // Page height follows the pager; each page scrolls vertically if its content is taller.
          nestedScrollEnabled
        />
      ) : null}
    </View>
  );
}
