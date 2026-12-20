import React from 'react';
import { View } from 'react-native';
import type { ArtName } from '../models/types';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { LottieAnimation, type AnimationName } from './LottieAnimation';
import { PrimaryButton } from './PrimaryButton';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

/** Disc and illustration sizes from the web spec. */
const DISC = 148;
const ART = 96;
const MESSAGE_MAX_WIDTH = 260;
/** Edge of a Lottie animation that replaces the disc. */
const ANIMATION = 120;

export interface EmptyStateProps {
  art?: ArtName;
  /** Small chip on the disc's corner. */
  icon?: IconName;
  /** A Lottie animation in place of the disc, art and icon chip. */
  animation?: AnimationName;
  title: string;
  /** One helpful sentence: say what happened and what to do next; never blame the user. */
  message: string;
  action?: string;
  onAction?: () => void;
  secondary?: string;
  onSecondary?: () => void;
}

/** Produce illustration on a `brand-subtle` disc, a title, one sentence and one action. */
export function EmptyState({ art = 'basket', icon, animation, title, message, action, onAction, secondary, onSecondary }: EmptyStateProps) {
  const { colors, space, size, shadow, radius } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.s4, paddingHorizontal: space.s3, gap: space.s1 }}>
      {animation ? (
        // Decorative: the title says what it shows.
        <View style={{ marginBottom: space.s1_5 }}><LottieAnimation name={animation} size={ANIMATION} accessible={false} /></View>
      ) : (
      <View
        style={{
          width: DISC, height: DISC, borderRadius: radius.full, backgroundColor: colors.brandSubtle,
          alignItems: 'center', justifyContent: 'center', marginBottom: space.s1_5,
        }}
      >
        <ProduceArt art={art} bare size={ART} />
        {icon ? (
          <View
            style={[
              {
                position: 'absolute', right: space.s0_5 + space.s0_5 / 2, bottom: space.s0_5 + space.s0_5 / 2, width: size.touchMin, height: size.touchMin,
                borderRadius: radius.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
              },
              shadow.md,
            ]}
          >
            <Icon name={icon} size={22} color="brand" />
          </View>
        ) : null}
      </View>
      )}
      <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{title}</Text>
      <Text variant="bodySm" color="inkMuted" style={{ textAlign: 'center', maxWidth: MESSAGE_MAX_WIDTH, marginBottom: space.s1_5 }}>
        {message}
      </Text>
      {action ? <PrimaryButton onPress={onAction} style={{ alignSelf: 'center' }}>{action}</PrimaryButton> : null}
      {secondary ? <Button variant="ghost" onPress={onSecondary} style={{ alignSelf: 'center' }}>{secondary}</Button> : null}
    </View>
  );
}
