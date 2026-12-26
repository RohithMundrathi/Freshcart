// Cloudflare Turnstile for the one anonymous, billed route: sending a login code. `CaptchaHost` (mounted once in the root
// layout) shows the check; `requestCaptcha` asks for a token. With no site key set it returns undefined and nothing is shown,
// so local dev and the mock app are unaffected. Supabase Auth verifies the token once the captcha is on in its settings.
export const CAPTCHA_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';
/** Turnstile only runs on a hostname you list for the widget; this is the one the in-app page claims. */
export const CAPTCHA_ORIGIN = process.env.EXPO_PUBLIC_TURNSTILE_ORIGIN ?? 'https://freshkart.app';

type Ask = () => Promise<string>;
let ask: Ask | null = null;
export const registerCaptcha = (fn: Ask | null) => { ask = fn; };

/** A token for `signInWithOtp({ options: { captchaToken } })`, or undefined when no captcha is configured. Rejects if cancelled or failed. */
export const requestCaptcha = async (): Promise<string | undefined> => (CAPTCHA_SITE_KEY && ask ? ask() : undefined);
