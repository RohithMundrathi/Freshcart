import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Avatar } from '../components/Avatar';
import { ChatBubble } from '../components/ChatBubble';
import { ChatComposer } from '../components/ChatComposer';
import { Chip } from '../components/Chip';
import { FaqList } from '../components/FaqList';
import { IconButton } from '../components/IconButton';
import { Reveal } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { TextLink } from '../components/TextLink';
import { TopicCard } from '../components/TopicCard';
import { TypingIndicator } from '../components/TypingIndicator';
import { SUPPORT } from '../data/support';
import { msgTime, useSupport } from '../hooks/useSupport';
import type { SupportAction } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useOrders, useToast, useUser } from '../state';
import { useTheme } from '../theme';

/** Header avatar size from the web spec. */
const SPEC = { avatar: 38 } as const;
const isActive = (status: number) => status >= 0 && status < 4;

/**
 * Customer support: FAQ accordion, then the saved chat (smart replies from the server, staff replies live), an order
 * picker that attaches an order to what you send, topic shortcuts and a keyboard-avoiding composer.
 */
export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const toast = useToast();
  const user = useUser();
  const { list: orders } = useOrders();
  const { faqs, faqStatus, msgs, chatStatus, status, more, loadOlder, sending, send } = useSupport();
  const [text, setText] = useState('');
  const [orderId, setOrderId] = useState<string | undefined>();
  const lastId = useRef<string | undefined>(undefined);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [keyboardUp, setKeyboardUp] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // In-progress orders first, then the most recent.
  const recent = useMemo(() => [...orders].sort((a, b) => Number(isActive(b.status)) - Number(isActive(a.status))).slice(0, SUPPORT.pickerOrders), [orders]);
  const submit = async (t: string) => { if (await send(t, orderId)) setText(''); };
  const act = (a: SupportAction) => {
    if (a.kind === 'human') { submit(SUPPORT.humanMsg); return; }
    const o = orders.find((x) => x.id === a.order);
    // Cancelling happens on the order's own screen, never from chat.
    router.push(a.kind === 'cancel' || !o || isActive(o.status) ? ROUTES.tracking(a.order) : ROUTES.orderSummary(a.order));
  };
  const call = async () => {
    try { await Linking.openURL(`tel:${SUPPORT.phone.replace(/\s/g, '')}`); } catch { toast.show({ type: 'error', message: SUPPORT.callFailed, detail: SUPPORT.phone }); }
  };
  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar
        surface onBack={() => (router.canGoBack() ? router.back() : router.replace(ROUTES.home))}
        actions={<IconButton icon="phone" label="Call support" onPress={call} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2 }}>
          <Avatar name={SUPPORT.header.avatar} size={SPEC.avatar} />
          <View style={{ flexShrink: 1 }}>
            <Text variant="subtitle" numberOfLines={1} accessibilityRole="header">{SUPPORT.header.name}</Text>
            <Text variant="caption" color="brandStrong" numberOfLines={1}>{SUPPORT.status(status)}</Text>
          </View>
        </View>
      </AppBar>

      {recent.length > 0 ? (
        <View style={{ paddingTop: space.s1_5, gap: space.s1 }}>
          <Text variant="caption" color="inkMuted" style={side}>{SUPPORT.orderPicker}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...side, gap: space.s1, paddingBottom: space.s0_5 }}>
            {recent.map((o) => {
              const id = o.uuid ?? o.id;
              return <Chip key={o.id} icon="package" active={orderId === id} onPress={() => setOrderId(orderId === id ? undefined : id)}>{o.id}</Chip>;
            })}
          </ScrollView>
        </View>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            // Follow new messages only; paging back or opening a FAQ keeps the position.
            const id = msgs.at(-1)?.id;
            if (id !== lastId.current || sending) { lastId.current = id; scroll.current?.scrollToEnd({ animated: true }); }
          }}
          contentContainerStyle={{ ...side, paddingVertical: space.s2, gap: space.s1_5 }}
        >
          {faqStatus === 'loading' ? (
            <View accessibilityLabel="Loading questions" accessibilityLiveRegion="polite" style={{ gap: space.s1 }}>
              {Array.from({ length: SUPPORT.skeletonFaqs }, (_, i) => <Skeleton key={i} height={48} />)}
            </View>
          ) : faqs.length > 0 ? (
            <FaqList title={SUPPORT.faqTitle} faqs={faqs} openId={openFaq} onToggle={(id) => setOpenFaq(openFaq === id ? null : id)} />
          ) : null}

          {more ? <TextLink onPress={loadOlder} style={{ textAlign: 'center', paddingVertical: space.s1_5 }}>{SUPPORT.earlier}</TextLink> : null}
          {chatStatus === 'loading' ? (
            <View accessibilityLabel="Loading messages" style={{ gap: space.s1 }}>
              <Skeleton height={56} width="70%" /><Skeleton height={56} width="60%" style={{ alignSelf: 'flex-end' }} />
            </View>
          ) : msgs.length === 0 ? (
            <ChatBubble from="bot" author={SUPPORT.author.bot} text={SUPPORT.greeting(user.profile.name.split(' ')[0] ?? '')} time={SUPPORT.now} />
          ) : null}
          {msgs.map((m) => (
            <Reveal key={m.id} duration={220} offset={0}>
              <ChatBubble from={m.from} author={m.from === 'me' ? undefined : SUPPORT.author[m.from]} text={m.text} time={msgTime(m.at)} />
              {m.actions ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s1, marginTop: space.s1 }}>
                  {m.actions.map((a, i) => <Chip key={i} soft icon={SUPPORT.actionIcons[a.kind]} onPress={() => act(a)}>{SUPPORT.actions[a.kind]}</Chip>)}
                </View>
              ) : null}
            </Reveal>
          ))}
          {sending ? <TypingIndicator label={SUPPORT.typing} /> : null}
          {status === 'waiting' && !sending && msgs.at(-1)?.from === 'me' ? (
            <Text variant="caption" color="inkMuted" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{SUPPORT.waiting}</Text>
          ) : null}

          {chatStatus === 'ready' && msgs.length === 0 ? (
            <View>
              <Text variant="caption" color="inkMuted" style={{ marginBottom: space.s1 }}>{SUPPORT.topicsTitle}</Text>
              <View style={{ gap: space.s1 }}>
                {[SUPPORT.topics.slice(0, 2), SUPPORT.topics.slice(2)].map((row, r) => (
                  <View key={r} style={{ flexDirection: 'row', gap: space.s1 }}>
                    {row.map((t) => <TopicCard key={t.id} icon={t.icon} label={t.label} onPress={() => submit(t.msg)} />)}
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View
          style={{
            ...side, paddingTop: space.s1_5, paddingBottom: keyboardUp ? space.s1_5 : Math.max(insets.bottom, space.s1_5),
            backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
          }}
        >
          {/* Keep the keyboard up while sending: edits are ignored instead of disabling the field. */}
          <ChatComposer value={text} onChangeText={(v) => { if (!sending) setText(v); }} onSend={() => submit(text)} placeholder={SUPPORT.placeholder} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
