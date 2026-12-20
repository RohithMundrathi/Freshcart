// Generates src/styles/tokens.generated.css (CSS variables per theme + Tailwind v4 @theme) from src/design/tokens.json.
// Run `npm run gen:tokens` after tokens.json changes. Never edit the output by hand.
import { readFileSync, writeFileSync } from 'node:fs';

const t = JSON.parse(readFileSync(new URL('../src/design/tokens.json', import.meta.url), 'utf8'));
const out = ['/* Generated from src/design/tokens.json by scripts/gen-tokens.mjs. Do not edit. */'];

for (const f of t.type.fonts) {
  out.push(`@font-face { font-family: ${f.family}; font-style: ${f.style}; font-weight: ${f.weight}; font-display: swap; src: url('/${f.file}') format('woff2'); unicode-range: ${f.unicodeRange}; }`);
}

const themeVars = (mode) => [
  ...t.color.tokens.map((c) => `  --${c.name}: ${c.value[mode]};`),
  ...t.shadow.tokens.map((s) => `  --${s.name}: ${s.value[mode]};`),
];
const flat = [
  `  --font-sans: ${t.type.families.sans};`,
  ...['spacing', 'radius', 'duration', 'size'].flatMap((k) => t[k].tokens.map((x) => `  --${x.name}: ${x.value};`)),
];
out.push(`:root, [data-theme="light"] {\n${themeVars('light').concat(flat).join('\n')}\n}`);
out.push(`[data-theme="dark"] {\n${themeVars('dark').join('\n')}\n}`);

// Tailwind utilities that point at the variables above, so dark mode follows data-theme.
const th = [
  `  --font-sans: var(--font-sans);`,
  ...t.color.tokens.map((c) => `  --color-${c.name}: var(--${c.name});`),
  ...t.spacing.tokens.map((s) => `  --spacing-${s.name.replace('space-', 's')}: var(--${s.name});`),
  ...t.radius.tokens.map((r) => `  --${r.name}: var(--${r.name});`),
  ...t.shadow.tokens.map((s) => `  --${s.name}: var(--${s.name});`),
  ...t.size.tokens.map((s) => `  --spacing-${s.name}: var(--${s.name});`),
  ...t.duration.tokens.map((d) => `  --${d.name}: var(--${d.name});`),
];
out.push(`@theme inline {\n${th.join('\n')}\n}`);

// Type styles are static, so they use the normal (non-inline) theme form: text-title, text-body-sm ...
const ty = t.type.groups.flatMap((g) => g.styles).flatMap((s) => [
  `  --text-${s.name}: ${s.fontSize};`,
  `  --text-${s.name}--line-height: ${s.lineHeight};`,
  `  --text-${s.name}--font-weight: ${s.fontWeight};`,
  `  --text-${s.name}--letter-spacing: ${s.letterSpacing};`,
]);
out.push(`@theme {\n${ty.join('\n')}\n}`);

writeFileSync(new URL('../src/styles/tokens.generated.css', import.meta.url), out.join('\n') + '\n');
