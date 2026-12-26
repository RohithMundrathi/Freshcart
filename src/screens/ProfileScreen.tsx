import { supabase } from '../api/supabase';
import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, api } from '../api/client';
import { AddressCard } from '../components/AddressCard';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { ADDRESS_FORM } from '../data/address';
import { useAddressDelete } from '../hooks/useAddressDelete';
import { IconButton } from '../components/IconButton';
import { ListGroup } from '../components/ListGroup';
import { ListRow } from '../components/ListRow';
import { Logo } from '../components/Logo';
import { PaymentOption } from '../components/PaymentOption';
import { ProfileHeader, type ProfileStat } from '../components/ProfileHeader';
import { Reveal } from '../components/Reveal';
import { Sheet } from '../components/Sheet';
import { Skeleton } from '../components/Skeleton';
import { Switch } from '../components/Switch';
import { Text } from '../components/Text';
import { TextField } from '../components/TextField';
import { WalletCard } from '../components/WalletCard';
import { LIVE_PAYMENT_METHODS, PAYMENT_METHODS } from '../data/catalog';
import { PROFILE } from '../data/profile';
import { formatINR } from '../models/product';
import type { UserProfile } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useCartStore, useHydrated, useOrders, useToast, useUI, useUser, useUserStore, useWishlist } from '../state';
import { useTheme } from '../theme';

type SheetName = null | 'edit' | 'addr' | 'pay' | 'about';

/** Profile tab: hero card (avatar, contact, member pill, stats) with edit sheet, wallet card, grouped account / orders / preferences / support rows, dark mode switch, and Log out with confirmation. */
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, duration, isDark, setMode } = useTheme();
  const user = useUser();
  const orders = useOrders();
  const wish = useWishlist();
  const ui = useUI();
  const toast = useToast();
  const ready = useHydrated([useUserStore]);

  const [sheet, setSheet] = useState<SheetName>(null);
  const del = useAddressDelete();
  const [draft, setDraft] = useState<UserProfile>(user.profile);
  const [emailError, setEmailError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [logout, setLogout] = useState(false);
  // The same remembered choice checkout opens with (cart store), from the same list checkout offers.
  const methods = supabase ? LIVE_PAYMENT_METHODS : PAYMENT_METHODS;
  const savedPay = useCartStore((s) => s.payMethod);
  const setPay = useCartStore((s) => s.setPayMethod);
  const pay = (methods.find((m) => m.id === savedPay) ?? methods[0]).id;
  const [wallet, setWallet] = useState<number | null>(null);

  // Not critical: if the balance can't load, the row stays hidden rather than showing a wrong figure.
  // On focus: the tab stays mounted, and checkout may have spent some since.
  useFocusEffect(useCallback(() => { api.wallet.balance().then(setWallet).catch(() => undefined); }, []));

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
    } catch (e) {
      // A bad email belongs next to the field; anything else is a network failure.
      if (e instanceof ApiError && e.code === 'BAD_EMAIL') setEmailError(e.message);
      else toast.show({ type: 'error', message: PROFILE.edit.failed, action: PROFILE.edit.retry, onAction: save });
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

  // Real savings on delivered orders: MRP vs price, coupon discounts and waived delivery fees.
  const saved = orders.list.filter((o) => o.status === 4 && o.bill)
    .reduce((s, o) => s + Math.max(0, o.bill!.mrpTotal - o.bill!.subtotal) + o.bill!.discount + o.bill!.deliveryWaived, 0);
  const stats: ProfileStat[] = [
    { value: orders.list.length, label: PROFILE.stats.orders, onPress: () => router.navigate(ROUTES.orders) },
    { value: wish.ids.length, label: PROFILE.stats.wishlist, onPress: () => router.push(ROUTES.wishlist) },
    { value: formatINR(saved), label: PROFILE.stats.saved },
  ];
  const R = PROFILE.rows;
  // Staggered entrance: each block rises a beat after the one above (Reveal shows instantly under reduce-motion).
  const rise = (i: number) => ({ delay: i * (duration.fast / 2), duration: duration.base, offset: space.s2 });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={PROFILE.title} actions={<IconButton icon="bell" label="Notifications" dot={ui.unread > 0} onPress={() => router.push(ROUTES.notifications)} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s0_5, paddingBottom: space.s4, gap: space.s3 }}>
        <Reveal {...rise(0)} style={{ gap: space.s2 }}>
          <ProfileHeader
            name={p.name} phone={p.phone} email={p.email} memberSince={p.memberSince ? PROFILE.memberSince(p.memberSince) : undefined}
            editLabel={PROFILE.editLabel} onEdit={() => { setDraft(p); setSheet('edit'); }} stats={stats}
          />
          {wallet !== null && <WalletCard title={PROFILE.walletCard.title} amount={formatINR(wallet / 100)} caption={PROFILE.walletCard.caption} />}
        </Reveal>

        <Reveal {...rise(1)}>
          <ListGroup title={PROFILE.groups.account}>
            <ListRow icon="pin" label={R.addresses.label} sub={R.addresses.sub(user.addresses.length)} onPress={() => setSheet('addr')} />
            <ListRow icon="heart" label={R.wishlist.label} sub={R.wishlist.sub(wish.ids.length)} onPress={() => router.push(ROUTES.wishlist)} />
          </ListGroup>
        </Reveal>

        <Reveal {...rise(2)}>
          <ListGroup title={PROFILE.groups.orders}>
            <ListRow icon="receipt" label={R.orders.label} sub={R.orders.sub} onPress={() => router.navigate(ROUTES.orders)} />
            <ListRow icon="card" label={R.payments.label} sub={R.payments.sub} onPress={() => setSheet('pay')} />
          </ListGroup>
        </Reveal>

        <Reveal {...rise(3)}>
          <ListGroup title={PROFILE.groups.preferences}>
            <ListRow icon="bell" label={R.notifications.label} sub={R.notifications.sub(ui.unread)} onPress={() => router.push(ROUTES.notifications)} />
            <ListRow
              icon={isDark ? 'moon' : 'sun'} label={R.dark.label} sub={isDark ? R.dark.on : R.dark.off} checked={isDark} onPress={() => setMode(isDark ? 'light' : 'dark')}
              right={<Switch checked={isDark} onChange={(v) => setMode(v ? 'dark' : 'light')} label={R.dark.label} />}
            />
          </ListGroup>
        </Reveal>

        <Reveal {...rise(4)}>
          <ListGroup title={PROFILE.groups.support}>
            <ListRow icon="chat" label={R.help.label} sub={R.help.sub} onPress={() => router.push(ROUTES.support)} />
            <ListRow icon="info" label={R.about.label} sub={R.about.sub} onPress={() => setSheet('about')} />
          </ListGroup>
        </Reveal>

        <Reveal {...rise(5)} style={{ gap: space.s2 }}>
          <ListGroup>
            <ListRow icon="logout" label={R.logout.label} tone="danger" right={null} onPress={() => setLogout(true)} />
          </ListGroup>
          <Text variant="caption" color="inkMuted" style={{ textAlign: 'center' }}>{PROFILE.version}</Text>
        </Reveal>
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
            label={PROFILE.edit.email} value={draft.email} onChangeText={(email) => { setDraft({ ...draft, email }); setEmailError(undefined); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            autoComplete="email" textContentType="emailAddress" help={PROFILE.edit.emailHelp} error={emailError}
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
            <SwipeToDelete key={a.id} label={`${a.tag}, ${a.line1}`} onDelete={() => del.ask(a)}>
              <AddressCard
                address={a} selected={user.addressId === a.id}
                onSelect={(id) => { user.selectAddress(id); toast.show({ type: 'success', message: PROFILE.addresses.makeDefault(a.tag) }); }}
                onEdit={(x) => { setSheet(null); router.push(ROUTES.editAddress(x.id)); }}
              />
            </SwipeToDelete>
          ))}
        </View>
        {/* Inside the sheet, so it opens over it (a second top-level Modal can't show over the sheet on iOS). */}
        {del.target ? (
          <ConfirmDialog
            open tone="danger" icon="trash" title={ADDRESS_FORM.remove.title(del.target.tag)} message={ADDRESS_FORM.remove.message}
            confirmLabel={ADDRESS_FORM.remove.confirm} loading={del.busy} onConfirm={del.confirm} onCancel={del.cancel}
          />
        ) : null}

      </Sheet>

      <Sheet open={sheet === 'pay'} onClose={() => setSheet(null)} title={PROFILE.payments.title}>
        <View accessibilityRole="radiogroup" style={{ gap: space.s1 }}>
          {methods.map((m) => (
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
