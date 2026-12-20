import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { AddressCard } from '../components/AddressCard';
import { AppBar } from '../components/AppBar';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconButton } from '../components/IconButton';
import { ListGroup } from '../components/ListGroup';
import { ListRow } from '../components/ListRow';
import { Logo } from '../components/Logo';
import { PaymentOption } from '../components/PaymentOption';
import { Sheet } from '../components/Sheet';
import { Skeleton } from '../components/Skeleton';
import { Switch } from '../components/Switch';
import { Text } from '../components/Text';
import { TextField } from '../components/TextField';
import { PAYMENT_METHODS } from '../data/catalog';
import { PROFILE } from '../data/profile';
import type { UserProfile } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useHydrated, useOrders, useToast, useUI, useUser, useUserStore, useWishlist } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Stat figure size from the web reference (`fk-num` 18/800). */
const SPEC = { statFont: 18, statLine: 24 } as const;

type SheetName = null | 'edit' | 'addr' | 'pay' | 'about';

/** Profile tab: profile card with edit sheet, stats, shopping / preferences / support rows, dark mode switch and Log out with confirmation. */
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, isDark, setMode } = useTheme();
  const user = useUser();
  const orders = useOrders();
  const wish = useWishlist();
  const ui = useUI();
  const toast = useToast();
  const ready = useHydrated([useUserStore]);

  const [sheet, setSheet] = useState<SheetName>(null);
  const [draft, setDraft] = useState<UserProfile>(user.profile);
  const [saving, setSaving] = useState(false);
  const [logout, setLogout] = useState(false);
  const [pay, setPay] = useState('upi');

  const p = user.profile;
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const nameOk = draft.name.trim().length > 0;

  const save = async () => {
    if (!nameOk || saving) return;
    setSaving(true);
    try {
      const next = await api.user.update(draft);
      user.update(next);
      setSheet(null);
      toast.show({ type: 'success', message: PROFILE.edit.saved });
    } catch {
      toast.show({ type: 'error', message: PROFILE.edit.failed, action: PROFILE.edit.retry, onAction: save });
    }
    setSaving(false);
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading profile" accessibilityLiveRegion="polite">
        <AppBar title={PROFILE.title} />
        <View style={{ ...side, paddingTop: space.s0_5, gap: space.s1_5 }}>
          <Skeleton variant="row" />
          {Array.from({ length: PROFILE.skeletons }, (_, i) => <Skeleton key={i} height={56} />)}
        </View>
      </View>
    );
  }

  const stats: { icon: string; value: string | number; label: string; onPress?: () => void }[] = [
    { icon: 'receipt', value: orders.list.length, label: PROFILE.stats.orders, onPress: () => router.navigate(ROUTES.orders) },
    { icon: 'heart', value: wish.ids.length, label: PROFILE.stats.wishlist, onPress: () => router.push(ROUTES.wishlist) },
    { icon: 'gift', value: PROFILE.saved, label: PROFILE.stats.saved },
  ];
  const card = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg } as const;
  const R = PROFILE.rows;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={PROFILE.title} actions={<IconButton icon="bell" label="Notifications" dot={ui.unread > 0} onPress={() => router.push(ROUTES.notifications)} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s0_5, paddingBottom: space.s3, gap: space.s2 }}>
        <View>
          <View style={{ ...card, flexDirection: 'row', alignItems: 'center', gap: space.s1_5 + space.s0_5 / 2, padding: space.s2 }}>
            <Avatar name={p.name} size={60} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="title" numberOfLines={1}>{p.name}</Text>
              <Text variant="bodySm" color="inkMuted">{p.phone}</Text>
              <Text variant="bodySm" color="inkMuted" numberOfLines={1}>{p.email}</Text>
            </View>
            <IconButton icon="edit" label="Edit profile" variant="outlined" onPress={() => { setDraft(p); setSheet('edit'); }} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2, marginTop: space.s1_5 - space.s0_5 / 2 }}>
            {stats.map((s) => (
              <Pressable
                key={s.label} disabled={!s.onPress} accessibilityRole={s.onPress ? 'button' : 'text'} accessibilityLabel={`${s.value} ${s.label}`} onPress={s.onPress}
                style={{ ...card, flex: 1, paddingVertical: space.s1_5, paddingHorizontal: space.s1, alignItems: 'center', minHeight: 44 }}
              >
                <Text style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.statFont, lineHeight: SPEC.statLine, fontVariant: ['tabular-nums'] }}>{s.value}</Text>
                <Text variant="caption" color="inkMuted">{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ListGroup title={PROFILE.groups.shopping}>
          <ListRow icon="receipt" label={R.orders.label} sub={R.orders.sub} onPress={() => router.navigate(ROUTES.orders)} />
          <ListRow icon="heart" label={R.wishlist.label} sub={R.wishlist.sub(wish.ids.length)} onPress={() => router.push(ROUTES.wishlist)} />
          <ListRow icon="pin" label={R.addresses.label} sub={R.addresses.sub(user.addresses.length)} onPress={() => setSheet('addr')} />
          <ListRow icon="wallet" label={R.payments.label} sub={R.payments.sub} onPress={() => setSheet('pay')} />
        </ListGroup>

        <ListGroup title={PROFILE.groups.preferences}>
          <ListRow icon="bell" label={R.notifications.label} sub={R.notifications.sub(ui.unread)} onPress={() => router.push(ROUTES.notifications)} />
          <ListRow
            icon={isDark ? 'moon' : 'sun'} label={R.dark.label} sub={isDark ? R.dark.on : R.dark.off} checked={isDark} onPress={() => setMode(isDark ? 'light' : 'dark')}
            right={<Switch checked={isDark} onChange={(v) => setMode(v ? 'dark' : 'light')} label={R.dark.label} />}
          />
        </ListGroup>

        <ListGroup title={PROFILE.groups.support}>
          <ListRow icon="chat" label={R.help.label} sub={R.help.sub} onPress={() => router.push(ROUTES.support)} />
          <ListRow icon="info" label={R.about.label} sub={R.about.sub} onPress={() => setSheet('about')} />
          <ListRow icon="logout" label={R.logout.label} tone="danger" right={null} onPress={() => setLogout(true)} />
        </ListGroup>
      </ScrollView>

      <Sheet
        open={sheet === 'edit'} onClose={() => setSheet(null)} title={PROFILE.edit.title}
        footer={<Button block loading={saving} disabled={!nameOk} onPress={save}>{PROFILE.edit.save}</Button>}
      >
        <View style={{ gap: space.s1_5 + space.s0_5 / 2 }}>
          <TextField
            label={PROFILE.edit.name} value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} autoComplete="name" textContentType="name"
            error={nameOk ? undefined : PROFILE.edit.nameRequired}
          />
          <TextField
            label={PROFILE.edit.phone} value={draft.phone} onChangeText={(phone) => setDraft({ ...draft, phone })} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
          />
          <TextField
            label={PROFILE.edit.email} value={draft.email} onChangeText={(email) => setDraft({ ...draft, email })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            autoComplete="email" textContentType="emailAddress" help={PROFILE.edit.emailHelp}
          />
        </View>
      </Sheet>

      <Sheet
        open={sheet === 'addr'} onClose={() => setSheet(null)} title={PROFILE.addresses.title}
        footer={(
          <Button
            block variant="secondary" icon="plus"
            onPress={() => {
              user.addAddress({ id: `n${Date.now()}`, tag: 'Other', name: p.name, line1: 'Plot 7, Jubilee Enclave', line2: 'Madhapur', city: 'Hyderabad 500033', phone: p.phone });
              toast.show({ type: 'success', message: PROFILE.addresses.added });
            }}
          >
            {PROFILE.addresses.add}
          </Button>
        )}
      >
        <View accessibilityRole="radiogroup" style={{ gap: space.s1 }}>
          {user.addresses.map((a) => (
            <AddressCard
              key={a.id} address={a} selected={user.addressId === a.id}
              onSelect={(id) => { user.selectAddress(id); toast.show({ type: 'success', message: PROFILE.addresses.makeDefault(a.tag) }); }}
            />
          ))}
        </View>
      </Sheet>

      <Sheet open={sheet === 'pay'} onClose={() => setSheet(null)} title={PROFILE.payments.title}>
        <View accessibilityRole="radiogroup" style={{ gap: space.s1 }}>
          {PAYMENT_METHODS.map((m) => (
            <PaymentOption key={m.id} method={m} selected={pay === m.id} onSelect={(id) => { setPay(id); toast.show({ type: 'success', message: PROFILE.payments.makeDefault(m.label) }); }} />
          ))}
        </View>
      </Sheet>

      <Sheet open={sheet === 'about'} onClose={() => setSheet(null)} title={PROFILE.about.title}>
        <View style={{ alignItems: 'center', paddingTop: space.s1, paddingBottom: space.s2 }}>
          <Logo size={48} tagline={PROFILE.about.tagline} />
          <Text color="inkMuted" style={{ marginTop: space.s2, alignSelf: 'stretch' }}>{PROFILE.about.body}</Text>
        </View>
      </Sheet>

      <ConfirmDialog
        open={logout} tone="danger" icon="logout" title={PROFILE.logout.title} message={PROFILE.logout.message} confirmLabel={PROFILE.logout.confirm}
        onCancel={() => setLogout(false)} onConfirm={() => { setLogout(false); api.auth.signOut().catch(() => undefined); user.logout(); router.replace(ROUTES.login); }}
      />
    </View>
  );
}
