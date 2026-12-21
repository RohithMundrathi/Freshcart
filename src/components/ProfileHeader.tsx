import React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { Avatar } from './Avatar';
import { Icon, ICON_SIZE } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

/** Hero geometry (profile redesign): wave band height, avatar edge and the surface ring around it. */
const SPEC = { wave: 96, avatar: 80, ring: 4 } as const;

export interface ProfileStat {
  value: string | number;
  label: string;
  onPress?: () => void;
}

export interface ProfileHeaderProps {
  name: string;
  phone: string;
  email?: string;
  /** Already-worded line ("Member since 2024"); omit to hide the pill. */
  memberSince?: string;
  editLabel: string;
  onEdit: () => void;
  stats: ProfileStat[];
}

/** Profile hero card: mint wave band, ringed initials avatar, name and contact, member pill and a divided stats strip. */
export function ProfileHeader({ name, phone, email, memberSince, editLabel, onEdit, stats }: ProfileHeaderProps) {
  const { colors, space, radius, shadow, size } = useTheme();
  return (
    // Shadow on the outer view: iOS clips shadows on a view with overflow hidden.
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow.sm }}>
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: 'hidden' }}>
        <Svg
          width="100%" height={SPEC.wave} viewBox="0 0 360 96" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}
          accessible={false} importantForAccessibility="no-hide-descendants"
        >
          <Path d="M0 0H360V60C300 88 240 96 180 80C120 64 60 58 0 76Z" fill={colors.brandSubtle} />
          <Path d="M0 0H360V36C290 64 220 70 160 52C100 34 50 36 0 52Z" fill={colors.brand} fillOpacity={0.08} />
        </Svg>

        <View style={{ alignItems: 'center', paddingHorizontal: space.s2, paddingTop: SPEC.wave - SPEC.avatar / 2 - SPEC.ring, paddingBottom: space.s2 }}>
          <View style={{ padding: SPEC.ring, borderRadius: radius.full, backgroundColor: colors.surface }}>
            <Avatar name={name} size={SPEC.avatar} />
          </View>
          <Text variant="titleLg" numberOfLines={1} accessibilityRole="header" style={{ marginTop: space.s1_5, textAlign: 'center' }}>{name}</Text>
          <Text variant="bodySm" color="inkMuted" numberOfLines={1} style={{ marginTop: space.s0_5, textAlign: 'center' }}>
            {email ? `${phone}  ·  ${email}` : phone}
          </Text>
          {memberSince ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5, marginTop: space.s1_5, paddingVertical: space.s0_5, paddingHorizontal: space.s1_5, borderRadius: radius.full, backgroundColor: colors.brandSubtle }}>
              <Icon name="leaf" size={ICON_SIZE.inline} color="brandInk" />
              <Text variant="caption" color="brandInk">{memberSince}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border }}>
          {stats.map((s, i) => (
            <Pressable
              key={s.label} disabled={!s.onPress} accessibilityRole={s.onPress ? 'button' : 'text'} accessibilityLabel={`${s.value} ${s.label}`} onPress={s.onPress}
              style={({ pressed }) => ({
                flex: 1, minWidth: 0, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', paddingVertical: space.s1_5,
                borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.border, backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
              })}
            >
              <Text variant="title" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>{s.value}</Text>
              <Text variant="caption" color="inkMuted" numberOfLines={1}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
        {/* Last child so it sits above the content block and gets the touch. */}
        <View style={{ position: 'absolute', top: space.s1, right: space.s1 }}>
          <IconButton icon="edit" label={editLabel} variant="outlined" round onPress={onEdit} />
        </View>
      </View>
    </View>
  );
}
