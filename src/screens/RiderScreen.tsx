import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { PermissionPrompt } from '../components/PermissionPrompt';
import { Skeleton } from '../components/Skeleton';
import { Switch } from '../components/Switch';
import { Text } from '../components/Text';
import { RIDER_COPY as COPY } from '../data/rider';
import { useRiderDeliveries } from '../hooks/useRiderDeliveries';
import { formatINR } from '../models/product';
import type { Delivery } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { currentLocationAccess, getSharing, requestLocationAccess, setSharing, stopTracking, syncTracking, type LocationAccess } from '../services/riderTracking';
import { useToast, useUser } from '../state';
import { useTheme } from '../theme';

/**
 * Delivery partner home: the orders they are out with, and one switch that shares their live location with those
 * customers (background tracking in src/services/riderTracking.ts). Customers and signed-out people are sent away.
 */
export default function RiderScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const { status, deliveries, reload } = useRiderDeliveries();

  const [sharing, setSharingState] = useState(false);
  const [access, setAccess] = useState<LocationAccess>('denied');
  const [confirm, setConfirm] = useState<Delivery | null>(null);
  const [busy, setBusy] = useState(false);

  const isRider = user.profile.role === 'rider';
  useEffect(() => { if (user.loggedIn && !isRider) router.replace(ROUTES.home); }, [user.loggedIn, isRider, router]);

  useEffect(() => { getSharing().then(setSharingState); currentLocationAccess().then(setAccess); }, []);

  // Keep the OS tracker in step with what the rider is carrying and whether sharing is on.
  const ids = deliveries.map((d) => d.id).join(',');
  useEffect(() => {
    if (status !== 'ready') return;
    syncTracking(ids ? ids.split(',') : []).catch(() => toast.show({ type: 'error', message: COPY.loadFailed }));
  }, [ids, sharing, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(async (on: boolean) => {
    if (on) {
      const a = await requestLocationAccess();
      setAccess(a);
      if (a === 'denied') return;
    }
    await setSharing(on);
    setSharingState(on);
  }, []);

  const call = async (d: Delivery) => {
    try { await Linking.openURL(`tel:${d.phone.replace(/\s/g, '')}`); } catch { toast.show({ type: 'error', message: COPY.callFailed, detail: d.phone }); }
  };

  const markDelivered = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      await api.rider.markDelivered(confirm.id);
      toast.show({ type: 'success', message: COPY.delivered.ok(confirm.publicId) });
      setConfirm(null);
      await reload();
    } catch (e) {
      toast.show({ type: 'error', message: COPY.loadFailed, detail: e instanceof Error ? e.message : undefined });
    }
    setBusy(false);
  };

  const logout = () => { stopTracking().catch(() => undefined); api.auth.signOut().catch(() => undefined); user.logout(); router.replace(ROUTES.login); };

  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const collectText = (d: Delivery) => (d.collect ? formatINR(d.collect) : '');

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={COPY.title} surface actions={<Button variant="ghost" size="sm" onPress={logout}>{COPY.logout}</Button>} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s2, paddingBottom: Math.max(insets.bottom, space.s1_5) + space.s3, gap: space.s2 }}>
        <Card title={COPY.sharing.title}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s2 }}>
            <Text color="inkMuted" variant="bodySm" style={{ flex: 1 }}>
              {!sharing ? COPY.sharing.off : deliveries.length === 0 ? COPY.sharing.idle : COPY.sharing.on}
            </Text>
            <Switch checked={sharing} onChange={toggle} label={COPY.sharing.title} />
          </View>
          {sharing && access === 'limited' ? <Text variant="caption" color="accentInk" style={{ marginTop: space.s1 }}>{COPY.sharing.limited}</Text> : null}
        </Card>

        {access === 'denied' && sharing === false && status === 'ready' && deliveries.length > 0 ? (
          <PermissionPrompt icon="pin" title={COPY.permission.title} message={COPY.permission.message} action={COPY.permission.action} onAction={() => toggle(true)} />
        ) : null}

        {status === 'loading' ? <Skeleton variant="row" count={2} /> : null}
        {status === 'error' ? (
          <EmptyState art="basket" icon="alert" title={COPY.loadFailed} message="Check your connection and try again." action="Try again" onAction={reload} />
        ) : null}
        {status === 'ready' && deliveries.length === 0 ? <EmptyState art="basket" icon="truck" title={COPY.empty.title} message={COPY.empty.message} /> : null}

        {deliveries.map((d) => (
          <Card key={d.id} title={d.publicId} action={d.customer || undefined}>
            <Text style={{ marginBottom: space.s1 }}>{d.address}</Text>
            <Text variant="label" color={d.collect ? 'accentInk' : 'inkMuted'} style={{ marginBottom: space.s1_5 }}>
              {d.collect ? COPY.collect(collectText(d)) : COPY.paid}
            </Text>
            <View style={{ flexDirection: 'row', gap: space.s1 }}>
              {d.phone ? <Button variant="secondary" size="sm" icon="phone" onPress={() => call(d)}>{COPY.call}</Button> : null}
              <Button size="sm" icon="check" onPress={() => setConfirm(d)}>{COPY.delivered.action}</Button>
            </View>
          </Card>
        ))}
      </ScrollView>

      <ConfirmDialog
        open={!!confirm} title={COPY.delivered.title} icon="check" confirmLabel={COPY.delivered.confirm} loading={busy}
        message={confirm ? COPY.delivered.message(confirm.publicId, collectText(confirm)) : ''}
        onCancel={() => setConfirm(null)} onConfirm={markDelivered}
      />
    </View>
  );
}
