import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Avatar } from '../components/Avatar';
import { ChatBubble } from '../components/ChatBubble';
import { ChatComposer } from '../components/ChatComposer';
import { FaqList } from '../components/FaqList';
import { IconButton } from '../components/IconButton';
import { Reveal } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { TopicCard } from '../components/TopicCard';
import { TypingIndicator } from '../components/TypingIndicator';
import { SUPPORT } from '../data/support';
import { useSupport } from '../hooks/useSupport';
import { ROUTES } from '../navigation/routes';
import { useToast } from '../state';
import { useTheme } from '../theme';

/** Presence dot on the agent's avatar (web spec: 10px with a 2px surface ring). */
const SPEC = { avatar: 38, presence: 10, ring: 2 } as const;

/** Customer support: FAQ accordion, chat with the support agent (typing indicator, topic shortcuts) and a keyboard-avoiding composer. */
export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const toast = useToast();
  const { faqs, faqStatus, msgs, typing, send } = useSupport();
  const [text, setText] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [keyboardUp, setKeyboardUp] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const submit = (t: string) => { if (send(t)) setText(''); };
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
          <View>
            <Avatar name={SUPPORT.header.avatar} size={SPEC.avatar} />
            <View
              style={{
                position: 'absolute', width: SPEC.presence + SPEC.ring * 2, height: SPEC.presence + SPEC.ring * 2, borderRadius: SPEC.presence,
                backgroundColor: colors.brand, borderWidth: SPEC.ring, borderColor: colors.surface, right: -SPEC.ring, bottom: -SPEC.ring,
              }}
            />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text variant="subtitle" numberOfLines={1} accessibilityRole="header">{SUPPORT.header.name}</Text>
            <Text variant="caption" color="brandStrong" numberOfLines={1}>{SUPPORT.header.status}</Text>
          </View>
        </View>
      </AppBar>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ ...side, paddingVertical: space.s2, gap: space.s1_5 }}
        >
          {faqStatus === 'loading' ? (
            <View accessibilityLabel="Loading questions" accessibilityLiveRegion="polite" style={{ gap: space.s1 }}>
              {Array.from({ length: SUPPORT.skeletonFaqs }, (_, i) => <Skeleton key={i} height={48} />)}
            </View>
          ) : faqs.length > 0 ? (
            <FaqList title={SUPPORT.faqTitle} faqs={faqs} openId={openFaq} onToggle={(id) => setOpenFaq(openFaq === id ? null : id)} />
          ) : null}

          <Text variant="caption" color="inkMuted" style={{ textAlign: 'center', marginVertical: space.s0_5 }}>{SUPPORT.today}</Text>
          {msgs.map((m) => (
            <Reveal key={m.id} duration={220} offset={0}><ChatBubble from={m.from} text={m.text} time={m.time} /></Reveal>
          ))}
          {typing ? <TypingIndicator label={SUPPORT.typing} /> : null}

          {msgs.length < SUPPORT.topicsUntil ? (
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
          <ChatComposer value={text} onChangeText={setText} onSend={() => submit(text)} placeholder={SUPPORT.placeholder} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
