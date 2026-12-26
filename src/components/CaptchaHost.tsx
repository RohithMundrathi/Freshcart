import React, { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { CAPTCHA } from '../data/captcha';
import { CAPTCHA_ORIGIN, CAPTCHA_SITE_KEY, registerCaptcha } from '../services/captcha';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

const SPEC = { maxWidth: 340, widgetHeight: 80, pad: 20 } as const;

const page = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=ready" async defer></script>
<style>html,body{margin:0;background:transparent;display:flex;justify-content:center;align-items:center;height:100%}</style></head>
<body><div id="w"></div><script>
function post(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))}
function ready(){turnstile.render('#w',{sitekey:${JSON.stringify(CAPTCHA_SITE_KEY)},callback:function(t){post({token:t})},'error-callback':function(){post({error:1})},'expired-callback':function(){post({error:1})}})}
</script></body></html>`;

type Pending = { resolve: (token: string) => void; reject: (e: Error) => void };

/** Mounted once in the root layout. Opens a small dialog with the Turnstile check while a login code is being requested. */
export function CaptchaHost() {
  const { colors, space, radius } = useTheme();
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (!CAPTCHA_SITE_KEY) return;
    registerCaptcha(() => new Promise<string>((resolve, reject) => setPending({ resolve, reject })));
    return () => registerCaptcha(null);
  }, []);

  const finish = (fn: (p: Pending) => void) => { if (pending) fn(pending); setPending(null); };
  if (!CAPTCHA_SITE_KEY) return null;

  return (
    <Modal visible={!!pending} transparent animationType="fade" statusBarTranslucent onRequestClose={() => finish((p) => p.reject(new Error(CAPTCHA.failed)))}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.s3, backgroundColor: colors.overlay }}>
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: SPEC.maxWidth, backgroundColor: colors.surfaceRaised, borderRadius: radius.xl, padding: SPEC.pad, gap: space.s1_5 }}>
          <Text variant="title">{CAPTCHA.title}</Text>
          <Text variant="body" color="inkMuted">{CAPTCHA.hint}</Text>
          <View style={{ height: SPEC.widgetHeight }}>
            <WebView
              originWhitelist={['*']} source={{ html: page, baseUrl: CAPTCHA_ORIGIN }} style={{ backgroundColor: 'transparent' }}
              onMessage={(e) => {
                const m = JSON.parse(e.nativeEvent.data) as { token?: string; error?: number };
                finish((p) => (m.token ? p.resolve(m.token) : p.reject(new Error(CAPTCHA.failed))));
              }}
            />
          </View>
          <Button variant="secondary" onPress={() => finish((p) => p.reject(new Error(CAPTCHA.failed)))}>{CAPTCHA.cancel}</Button>
        </View>
      </View>
    </Modal>
  );
}
