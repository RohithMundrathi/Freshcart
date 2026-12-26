import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { MAP_PICKER_AVAILABLE, MapPinPicker } from '../components/MapPinPicker';
import { Text } from '../components/Text';
import { TextField } from '../components/TextField';
import { ADDRESS_FORM as F } from '../data/address';
import { useAddressDelete } from '../hooks/useAddressDelete';
import { useAddressSearch } from '../hooks/useAddressSearch';
import type { LatLng } from '../models/geo';
import type { Address } from '../models/types';
import type { PlaceAddress } from '../models/places';
import { currentFix, lastKnownFix, type FixResult } from '../services/currentLocation';
import { useToast, useUI, useUser } from '../state';
import { useTheme } from '../theme';

type Tag = (typeof F.tags)[number];
type Fields = { line1: string; line2: string; city: string; pincode: string; name: string; phone: string };

const digits = (s: string) => s.replace(/\D/g, '');
/** The app keeps city and pincode together ("Hyderabad 500034"); the form edits them apart. */
const splitCity = (s: string) => { const m = s.match(/^(.*?)\s*(\d{6})$/); return m ? { city: m[1], pincode: m[2] } : { city: s, pincode: '' }; };
const validate = (f: Fields): Partial<Record<keyof Fields, string>> => ({
  ...(f.line1.trim() ? {} : { line1: F.errors.line1 }),
  ...(f.city.trim() ? {} : { city: F.errors.city }),
  ...(/^\d{6}$/.test(f.pincode) ? {} : { pincode: F.errors.pincode }),
  ...(f.name.trim() ? {} : { name: F.errors.name }),
  ...(digits(f.phone).length >= 10 ? {} : { phone: F.errors.phone }),
});

/** Wait after the map rests before looking the spot up, so a quick second nudge doesn't cost a lookup. */
const PIN_SETTLE_MS = 250;

/**
 * Add a delivery address: drag the map pin or tap a spot (looked up on OpenStreetMap), detect where you are, or search
 * (Google Places through the `places` function), then check the fields and pick Home, Work or Other. The guessed type is
 * only a suggestion. `?detect=1` starts detecting on open. Without the native map (Expo Go) the map is left out.
 */
export default function AddAddressScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, size } = useTheme();
  const toast = useToast();
  const user = useUser();
  const { detect, id } = useLocalSearchParams<{ detect?: string; id?: string }>();
  // Edit mode: the saved address this screen opened on (`?id=`); its fields and pin are the starting point.
  const editing = id ? user.addresses.find((a) => a.id === id) : undefined;
  const saved = editing ? splitCity(editing.city) : null;

  const [near, setNear] = useState<LatLng | null>(null);
  const search = useAddressSearch(near);
  const [fields, setFields] = useState<Fields>(editing && saved
    ? { line1: editing.line1, line2: editing.line2, city: saved.city, pincode: saved.pincode, name: editing.name, phone: editing.phone }
    : { line1: '', line2: '', city: '', pincode: '', name: user.profile.name, phone: user.profile.phone });
  const [tag, setTag] = useState<Tag>(editing && (F.tags as readonly string[]).includes(editing.tag) ? (editing.tag as Tag) : 'Home');
  const [hint, setHint] = useState<{ formatted: string; tag: Tag } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locNote, setLocNote] = useState<{ text: string; settings?: boolean } | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  // Leave before the store drops the address: otherwise this screen turns back into "Add address" for a frame.
  const del = useAddressDelete(() => router.back());
  const [resolving, setResolving] = useState(false);
  const ui = useUI();
  // Map: where it should be, and the address under the pin (or that it's being looked up).
  const [center, setCenter] = useState<LatLng | null>(null);
  const [pin, setPin] = useState<{ busy: boolean; line: string | null }>({ busy: false, line: null });
  const lookup = useRef<{ key: string; timer?: ReturnType<typeof setTimeout>; ctl?: AbortController }>({ key: '' });
  // True once the person has a spot of their own on the map (a fix or a search pick), so the map's own moves are looked up.
  const follow = useRef(false);
  // The spot saved with the address: the last one the pin or a search pick settled on (none until the person chose one).
  const spot = useRef<LatLng | null>(null);

  const set = (k: keyof Fields) => (v: string) => setFields((f) => ({ ...f, [k]: k === 'pincode' ? digits(v).slice(0, 6) : v }));
  const apply = (a: PlaceAddress) => {
    setFields((f) => ({ ...f, line1: a.line1, line2: a.line2, city: a.city, pincode: a.pincode }));
    // Editing keeps the tag the person already chose; a new address takes the lookup's guess.
    if (!editing) setTag(a.tag);
    setHint({ formatted: a.formatted, tag: a.tag });
  };

  /** Look up the address at a spot (the latest one wins: an earlier lookup still running is dropped). */
  const lookUp = (at: LatLng, now = false) => {
    const key = `${at.lat.toFixed(5)},${at.lng.toFixed(5)}`;
    const l = lookup.current;
    if (key === l.key) return;
    l.key = key;
    spot.current = at;
    clearTimeout(l.timer); l.ctl?.abort();
    setPin({ busy: true, line: null }); setLocNote(null);
    l.timer = setTimeout(async () => {
      const ctl = new AbortController();
      l.ctl = ctl;
      try {
        const a = await api.places.reverse(at.lat, at.lng, ctl.signal);
        if (ctl.signal.aborted) return;
        apply(a);
        setPin({ busy: false, line: a.line1 || a.formatted });
      } catch (e) {
        if (ctl.signal.aborted) return;
        setPin({ busy: false, line: null });
        setLocNote({ text: e instanceof Error && e.message ? e.message : F.location.lookupFailed });
      }
    }, now ? 0 : PIN_SETTLE_MS);
  };
  useEffect(() => () => { clearTimeout(lookup.current.timer); lookup.current.ctl?.abort(); }, []);

  const goTo = (at: LatLng) => { follow.current = true; setNear(at); setCenter(at); lookUp(at, true); };

  const useMyLocation = async () => {
    if (locating) return;
    setLocating(true); setLocNote(null);
    const fix: FixResult = await currentFix();
    setLocating(false);
    if (!fix.ok) { setLocNote({ text: F.location[fix.reason], settings: fix.reason === 'blocked' }); return; }
    goTo(fix.at);
  };

  // Open the map at once: on the last known position if location is already allowed (then refine it), else on the store's area.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Editing: open on the saved pin without looking it up again, so the saved lines stay until the pin moves.
    if (editing) {
      if (editing.lat != null && editing.lng != null) {
        const at = { lat: editing.lat, lng: editing.lng };
        lookup.current.key = `${at.lat.toFixed(5)},${at.lng.toFixed(5)}`;
        spot.current = at; follow.current = true;
        setCenter(at); setNear(at); setPin({ busy: false, line: editing.line1 });
      } else if (ui.store) setCenter(ui.store);
      return;
    }
    (async () => {
      const last = await lastKnownFix();
      if (last) goTo(last); else if (ui.store) setCenter(ui.store);
      if (detect === '1' || last) useMyLocation();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (i: number) => {
    if (resolving) return;
    setResolving(true);
    const a = await search.pick(search.results[i]);
    setResolving(false);
    if (!a) { toast.show({ type: 'error', message: F.searchFailed }); return; }
    apply(a);
    if (a.lat != null && a.lng != null) {
      lookup.current.key = `${a.lat.toFixed(5)},${a.lng.toFixed(5)}`;
      spot.current = { lat: a.lat, lng: a.lng };
      follow.current = true; setCenter({ lat: a.lat, lng: a.lng }); setPin({ busy: false, line: a.line1 || a.formatted });
    }
  };

  const errors = validate(fields);
  const save = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length || saving) return;
    setSaving(true);
    const draft: Address = {
      id: editing?.id ?? `new${Date.now()}`, tag, name: fields.name.trim(), line1: fields.line1.trim(), line2: fields.line2.trim(),
      city: `${fields.city.trim()} ${fields.pincode}`, phone: fields.phone.trim(),
      ...(spot.current ? { lat: spot.current.lat, lng: spot.current.lng } : {}),
    };
    try {
      if (editing) user.updateAddress(supabase ? await api.addresses.update(draft) : draft);
      else user.addAddress(supabase ? await api.addresses.add(draft) : draft);
      toast.show({ type: 'success', message: editing ? F.updated : F.saved });
      router.back();
    } catch (e) {
      toast.show({ type: 'error', message: e instanceof Error && e.message ? e.message : 'Couldn’t save the address. Try again.' });
      setSaving(false);
    }
  };

  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const field = (k: keyof Fields) => (showErrors ? errors[k] : undefined);
  const searchNote = search.status === 'error' ? F.searchFailed : search.status === 'ready' && search.results.length === 0 ? F.noResults : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={editing ? F.editTitle : F.title} surface onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: space.s3, gap: space.s2 }}
        >
          <MapPinPicker
            center={center} locating={locating} onLocate={useMyLocation} label={F.map.label} locateLabel={F.map.locate}
            busy={pin.busy} tip={pin.busy ? F.map.looking : pin.line ? F.map.here(pin.line) : F.map.hint}
            onPick={(at, byUser) => { if (byUser) follow.current = true; if (follow.current) lookUp(at); }}
          />
          <View style={{ ...side, gap: space.s2, paddingTop: MAP_PICKER_AVAILABLE ? 0 : space.s2 }}>
          {MAP_PICKER_AVAILABLE ? <Text variant="caption" color="inkMuted">{F.map.osm}</Text> : null}
          <Button block variant="secondary" icon="target" loading={locating} onPress={useMyLocation}>{locating ? F.detecting : F.detect}</Button>
          {locNote ? (
            <View style={{ gap: space.s1 }}>
              <Text variant="bodySm" color="errorInk" accessibilityLiveRegion="polite">{locNote.text}</Text>
              {locNote.settings ? <Button size="sm" variant="tonal" onPress={() => Linking.openSettings()}>{F.location.settings}</Button> : null}
            </View>
          ) : null}

          <View style={{ gap: space.s1 }}>
            <TextField
              label={F.searchLabel} icon="search" value={search.q} onChangeText={search.setQ} placeholder={F.searchPlaceholder}
              autoCapitalize="words" autoCorrect={false} returnKeyType="search"
            />
            {/* Inline, not an overlay: Android ignores touches outside a parent's bounds. */}
            {search.status === 'loading' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }} accessibilityLiveRegion="polite">
                <ActivityIndicator color={colors.brand} /><Text variant="bodySm" color="inkMuted">{F.searching}</Text>
              </View>
            ) : null}
            {search.results.map((r, i) => (
              <Pressable
                key={r.place_id} accessibilityRole="button" accessibilityLabel={`${r.primary}, ${r.secondary}`} disabled={resolving} onPress={() => choose(i)}
                style={({ pressed }) => ({
                  minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space.s1_5, paddingHorizontal: space.s1_5, paddingVertical: space.s1,
                  borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surfaceSunken : colors.surface,
                })}
              >
                <Icon name="pin" size={20} color="inkMuted" />
                <View style={{ flex: 1 }}>
                  <Text variant="body" numberOfLines={1}>{r.primary}</Text>
                  {r.secondary ? <Text variant="caption" color="inkMuted" numberOfLines={1}>{r.secondary}</Text> : null}
                </View>
              </Pressable>
            ))}
            {searchNote ? <Text variant="bodySm" color="inkMuted" accessibilityLiveRegion="polite">{searchNote}</Text> : null}
            {search.results.length ? <Text variant="caption" color="inkMuted">{F.google}</Text> : null}
          </View>

          {hint ? <Text variant="bodySm" color="brandInk" accessibilityLiveRegion="polite">{F.filled(hint.formatted)}</Text> : null}

          <Text variant="overline" upper color="inkMuted" accessibilityRole="header">{F.details}</Text>
          <TextField label={F.line1} value={fields.line1} onChangeText={set('line1')} error={field('line1')} autoComplete="street-address" textContentType="streetAddressLine1" />
          <TextField label={F.line2} value={fields.line2} onChangeText={set('line2')} textContentType="streetAddressLine2" />
          <View style={{ flexDirection: 'row', gap: space.s1_5 }}>
            <View style={{ flex: 1 }}><TextField label={F.city} value={fields.city} onChangeText={set('city')} error={field('city')} textContentType="addressCity" /></View>
            <View style={{ flex: 1 }}>
              <TextField label={F.pincode} value={fields.pincode} onChangeText={set('pincode')} error={field('pincode')} keyboardType="number-pad" maxLength={6} autoComplete="postal-code" textContentType="postalCode" />
            </View>
          </View>

          <View style={{ gap: space.s1 }}>
            <Text variant="overline" upper color="inkMuted" accessibilityRole="header">{F.saveAs}</Text>
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space.s1 }}>
              {F.tags.map((t) => <Chip key={t} soft active={tag === t} onPress={() => setTag(t)} icon={t === 'Work' ? 'briefcase' : t === 'Home' ? 'home' : 'pin'}>{t}</Chip>)}
            </View>
            {hint ? <Text variant="caption" color="inkMuted">{F.suggested(hint.tag)}</Text> : null}
          </View>

          <TextField label={F.name} value={fields.name} onChangeText={set('name')} error={field('name')} autoComplete="name" textContentType="name" autoCapitalize="words" />
          <TextField label={F.phone} value={fields.phone} onChangeText={set('phone')} error={field('phone')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
          {editing ? <Button block variant="destructive" icon="trash" disabled={saving} onPress={() => editing && del.ask(editing)}>{F.remove.action}</Button> : null}
          </View>
        </ScrollView>

        <View style={{ ...side, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Button block size="lg" loading={saving} onPress={save}>{editing ? F.saveChanges : F.save}</Button>
        </View>
      </KeyboardAvoidingView>
      {del.target ? (
        <ConfirmDialog
          open tone="danger" icon="trash" title={F.remove.title(del.target.tag)} message={F.remove.message}
          confirmLabel={F.remove.confirm} loading={del.busy} onConfirm={del.confirm} onCancel={del.cancel}
        />
      ) : null}
    </View>
  );
}
