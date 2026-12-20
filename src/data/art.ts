// FreshKart produce illustrations — original flat SVG artwork, 120×120 viewBox.
// Each entry is an SVG string so it can be rendered inline (ProduceArt) and exported as an asset file.

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">${body}</svg>`;

const shadow = `<ellipse cx="60" cy="108" rx="34" ry="5" fill="#0B1F16" opacity=".10"/>`;

export const ART: Record<string, string> = {
  tomato: svg(`${shadow}
    <circle cx="60" cy="66" r="38" fill="#E3473A"/>
    <path d="M24 72a38 38 0 0 0 72 0c-6 16-20 27-36 27S30 88 24 72z" fill="#C7362B"/>
    <ellipse cx="44" cy="52" rx="10" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 44 52)"/>
    <path d="M60 30l7 8 11-3-6 9 9 6-12 1-3 10-6-8-6 8-3-10-12-1 9-6-6-9 11 3z" fill="#2E9A5E"/>
    <path d="M60 30c0-6 2-10 6-13" stroke="#237A4A" stroke-width="4" stroke-linecap="round"/>`),

  potato: svg(`${shadow}
    <path d="M22 66c-3-20 14-36 36-38 22-2 42 8 42 28 0 22-18 40-42 40-20 0-33-12-36-30z" fill="#D4A762"/>
    <path d="M24 76c6 14 18 22 34 22 22 0 38-14 41-34-6 16-22 26-41 26-14 0-26-5-34-14z" fill="#BC8C47"/>
    <ellipse cx="46" cy="46" rx="11" ry="6" fill="#fff" opacity=".28" transform="rotate(-20 46 46)"/>
    <circle cx="70" cy="52" r="2.6" fill="#9C7234"/><circle cx="48" cy="70" r="2.4" fill="#9C7234"/>
    <circle cx="80" cy="74" r="2.2" fill="#9C7234"/><circle cx="62" cy="84" r="2" fill="#9C7234"/>`),

  onion: svg(`${shadow}
    <path d="M60 22c4 10 10 14 20 22 14 11 18 28 10 42-7 12-18 18-30 18s-23-6-30-18c-8-14-4-31 10-42 10-8 16-12 20-22z" fill="#B0466A"/>
    <path d="M60 30c-3 14-8 34-6 72M60 30c3 14 8 34 6 72M60 30c-12 16-20 38-14 70M60 30c12 16 20 38 14 70" stroke="#8E3254" stroke-width="2" opacity=".55"/>
    <path d="M30 86c7 12 18 18 30 18s23-6 30-18c-8 7-18 10-30 10s-22-3-30-10z" fill="#8E3254"/>
    <ellipse cx="45" cy="60" rx="6" ry="12" fill="#fff" opacity=".25" transform="rotate(18 45 60)"/>
    <path d="M60 24c-2-6 0-10 3-14" stroke="#7C9A4E" stroke-width="3.5" stroke-linecap="round"/>`),

  carrot: svg(`${shadow}
    <path d="M38 50c10-8 26-8 34 2 4 5 3 11-1 16L32 104c-3 3-8 0-6-4l12-50z" fill="#F08A2C" transform="translate(6 -4)"/>
    <path d="M52 60l9 4M48 74l8 3M42 88l7 3" stroke="#C96A18" stroke-width="3" stroke-linecap="round"/>
    <path d="M70 46c2-12 10-22 22-26-4 10-8 18-16 26" fill="#34A065"/>
    <path d="M66 42c-4-12-2-24 6-32 2 10 2 20-2 30" fill="#2E8F5A"/>
    <path d="M74 50c10-6 22-6 32 0-10 4-20 6-30 4" fill="#3DAE6F"/>`),

  cucumber: svg(`${shadow}
    <rect x="12" y="44" width="96" height="34" rx="17" fill="#3E9B55" transform="rotate(-24 60 61)"/>
    <rect x="16" y="56" width="88" height="14" rx="7" fill="#2D7F43" opacity=".55" transform="rotate(-24 60 61)"/>
    <path d="M34 66l2 2M48 58l2 2M62 52l2 2M76 46l2 2M44 76l2 2M58 70l2 2M72 62l2 2M86 56l2 2" stroke="#BFE3A8" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="42" cy="58" rx="12" ry="4" fill="#fff" opacity=".25" transform="rotate(-24 42 58)"/>
    <path d="M99 34l6-5" stroke="#6B5A2E" stroke-width="4" stroke-linecap="round"/>`),

  spinach: svg(`${shadow}
    <path d="M60 104V58" stroke="#6CB55A" stroke-width="5" stroke-linecap="round"/>
    <path d="M58 70C38 72 22 58 24 36c18-2 34 10 36 30" fill="#2F8A4E"/>
    <path d="M62 70c20 2 36-12 34-34-18-2-34 10-36 30" fill="#3BA05C"/>
    <path d="M60 60c-12-10-14-30-2-46 12 14 12 32 2 46z" fill="#2A7A46"/>
    <path d="M26 38l32 30M94 38L62 68M58 16v42" stroke="#8ED07A" stroke-width="2" stroke-linecap="round" opacity=".8"/>
    <path d="M50 100h20l-3 6H53z" fill="#C8A36A"/>`),

  chilli: svg(`${shadow}
    <path d="M30 38c10 2 16 8 20 18 8 20 18 34 44 46 4 2 2 8-2 7-30-4-50-22-60-44-5-11-6-20-2-27z" fill="#3DA34E"/>
    <path d="M36 50c4 16 16 32 34 42-20-6-34-20-40-36z" fill="#2E8A3E"/>
    <path d="M40 44c3 8 7 16 13 22" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".3"/>
    <path d="M30 38c-2-8 2-16 10-20" stroke="#5E7F2C" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M26 40c4-4 10-4 14 0" stroke="#4F8E2E" stroke-width="5" stroke-linecap="round"/>`),

  cauliflower: svg(`${shadow}
    <path d="M22 70c-4 18 14 34 38 34s42-16 38-34c-12 8-26 12-38 12s-26-4-38-12z" fill="#3B9A5C"/>
    <path d="M14 66c10-6 22-4 30 4-6 10-20 12-30-4zM106 66c-10-6-22-4-30 4 6 10 20 12 30-4z" fill="#2F8550"/>
    <circle cx="40" cy="58" r="15" fill="#F4EEDC"/><circle cx="60" cy="48" r="17" fill="#FBF7EA"/>
    <circle cx="80" cy="58" r="15" fill="#F4EEDC"/><circle cx="50" cy="70" r="14" fill="#EDE4CA"/>
    <circle cx="70" cy="70" r="14" fill="#EDE4CA"/><circle cx="60" cy="62" r="12" fill="#F7F1E0"/>
    <circle cx="54" cy="42" r="4" fill="#fff" opacity=".8"/>`),

  capsicum: svg(`${shadow}
    <path d="M60 34c-14-8-38-2-38 28 0 24 12 42 26 42 6 0 9-3 12-3s6 3 12 3c14 0 26-18 26-42 0-30-24-36-38-28z" fill="#2E9A4F"/>
    <path d="M60 36c-6 12-8 40 0 64 8-24 6-52 0-64z" fill="#257F40"/>
    <path d="M36 52c-4 10-4 24 2 34" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".28"/>
    <path d="M52 34c2-6 8-8 14-6" stroke="#2A6B35" stroke-width="7" stroke-linecap="round"/>
    <path d="M60 28c0-6 2-12 8-16" stroke="#4D7A2E" stroke-width="4" stroke-linecap="round"/>`),

  broccoli: svg(`${shadow}
    <path d="M52 66h16l4 38H48z" fill="#8CC36A"/>
    <path d="M60 70l-14-8M60 74l14-10" stroke="#8CC36A" stroke-width="6" stroke-linecap="round"/>
    <circle cx="38" cy="50" r="16" fill="#2E8048"/><circle cx="60" cy="38" r="20" fill="#348F51"/>
    <circle cx="82" cy="50" r="16" fill="#2E8048"/><circle cx="48" cy="62" r="12" fill="#2A7442"/>
    <circle cx="72" cy="62" r="12" fill="#2A7442"/>
    <circle cx="52" cy="30" r="5" fill="#5BB26F" opacity=".7"/><circle cx="32" cy="44" r="4" fill="#5BB26F" opacity=".6"/>`),

  apple: svg(`${shadow}
    <path d="M60 36c-8-6-34-8-36 22-2 26 16 46 30 46 3 0 4-2 6-2s3 2 6 2c14 0 32-20 30-46-2-30-28-28-36-22z" fill="#D9363E"/>
    <path d="M28 70c4 18 16 34 26 34 3 0 4-2 6-2s3 2 6 2c10 0 22-16 26-34-8 12-20 20-32 20s-24-8-32-20z" fill="#B82A31"/>
    <ellipse cx="40" cy="54" rx="6" ry="11" fill="#fff" opacity=".32" transform="rotate(20 40 54)"/>
    <path d="M60 36c0-8 2-14 6-18" stroke="#6B4A2A" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 28c6-10 18-12 24-8-6 8-16 10-24 8z" fill="#3BA05C"/>`),

  banana: svg(`${shadow}
    <path d="M22 44c6 30 30 52 62 50 10-1 18-6 20-12-14 8-40 6-58-12-10-10-14-20-14-28-4-4-10-2-10 2z" fill="#F2C94C"/>
    <path d="M26 46c8 26 30 44 60 44-26 4-50-14-60-44z" fill="#E0AE2E"/>
    <path d="M18 38l8 8" stroke="#5E4A1E" stroke-width="5" stroke-linecap="round"/>
    <path d="M40 56c8 12 20 20 34 24" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".4"/>`),

  lemon: svg(`${shadow}
    <ellipse cx="60" cy="64" rx="40" ry="30" fill="#F4D23C" transform="rotate(-18 60 64)"/>
    <path d="M22 76c10 18 36 26 58 18 12-4 18-12 20-20-8 14-28 22-48 18-12-2-22-8-30-16z" fill="#E2B91F"/>
    <path d="M94 46l8-6M20 82l-6 4" stroke="#E2B91F" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="46" cy="52" rx="12" ry="5" fill="#fff" opacity=".35" transform="rotate(-24 46 52)"/>
    <path d="M86 36c4-8 12-10 18-8-4 6-10 10-18 8z" fill="#3BA05C"/>`),

  beetroot: svg(`${shadow}
    <circle cx="60" cy="70" r="30" fill="#8E2350"/>
    <path d="M32 80c6 14 16 22 28 22s22-8 28-22c-8 8-18 12-28 12s-20-4-28-12z" fill="#6E1A3E"/>
    <path d="M60 100c0 6 2 8 4 10" stroke="#6E1A3E" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="48" cy="60" rx="7" ry="10" fill="#fff" opacity=".22" transform="rotate(25 48 60)"/>
    <path d="M56 42c-10-10-12-24-4-32 6 8 8 20 4 32z" fill="#3BA05C"/>
    <path d="M64 42c6-12 18-18 28-14-4 10-16 16-28 14z" fill="#2F8A4E"/>
    <path d="M56 42l-2-28M64 42l22-12" stroke="#B23A6A" stroke-width="2.5" stroke-linecap="round"/>`),

  coriander: svg(`${shadow}
    <path d="M60 104c0-22-6-38-18-50M60 104c0-22 6-38 18-50M60 104V36" stroke="#6CB55A" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="40" cy="50" r="11" fill="#3BA05C"/><circle cx="31" cy="42" r="8" fill="#2F8A4E"/>
    <circle cx="80" cy="50" r="11" fill="#3BA05C"/><circle cx="89" cy="42" r="8" fill="#2F8A4E"/>
    <circle cx="60" cy="32" r="12" fill="#348F51"/><circle cx="52" cy="22" r="8" fill="#3BA05C"/><circle cx="68" cy="22" r="8" fill="#2F8A4E"/>
    <path d="M50 102h20l-2 6H52z" fill="#C8A36A"/>`),

  essentials: svg(`${shadow}
    <rect x="28" y="40" width="30" height="62" rx="8" fill="#F4F1EA" stroke="#D9D3C4" stroke-width="2"/>
    <path d="M32 40l4-14h14l4 14" fill="#E6E0D2"/>
    <rect x="31" y="62" width="24" height="22" rx="4" fill="#2F8A4E"/>
    <path d="M62 64c0-10 8-18 18-18h4c10 0 18 8 18 18v38H62z" fill="#E2B46A"/>
    <path d="M62 64c0-10 8-18 18-18h4c10 0 18 8 18 18" stroke="#C89442" stroke-width="3"/>
    <path d="M72 76h20M72 86h20" stroke="#C89442" stroke-width="3" stroke-linecap="round"/>`),

  organic: svg(`${shadow}
    <path d="M60 104c-2-28 2-52 32-74-34 4-54 26-52 54" stroke="#2A7A46" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 84C22 74 18 52 28 34c20 8 28 30 12 50z" fill="#3BA05C"/>
    <path d="M62 70c4-24 22-38 44-38-2 24-20 40-44 38z" fill="#2F8A4E"/>
    <path d="M30 40c4 14 8 28 10 44M66 66c10-10 24-20 38-32" stroke="#8ED07A" stroke-width="2" stroke-linecap="round" opacity=".8"/>`),

  basket: svg(`${shadow}
    <circle cx="44" cy="52" r="14" fill="#E3473A"/><path d="M44 38l3 4 5-1-3 4 4 3h-6l-3 4-3-4h-6l4-3-3-4 5 1z" fill="#2E9A5E"/>
    <circle cx="76" cy="50" r="16" fill="#348F51"/><circle cx="64" cy="46" r="10" fill="#2E8048"/>
    <path d="M56 44l10-14 6 4-8 14z" fill="#F08A2C"/>
    <path d="M18 60h84l-8 40c-1 4-4 6-8 6H34c-4 0-7-2-8-6z" fill="#C8955A"/>
    <path d="M24 72h72M28 86h64M44 60l-2 46M60 60v46M76 60l2 46" stroke="#A8743E" stroke-width="3"/>
    <rect x="14" y="56" width="92" height="8" rx="4" fill="#B5814A"/>`),
};

// FreshKart mark — an original leaf whose midrib forms a check, inside a rounded tile.
export const LOGO_MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="18" fill="#16845B"/><path d="M48 14C30 14 16 24 16 40c0 4 1 7 3 10 3-12 11-20 22-25-8 7-14 15-17 27 3 1 6 2 10 2 15 0 24-14 24-30V14z" fill="#FFFFFF"/><path d="M27 44l5 5 9-12" stroke="#16845B" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const ILLUSTRATION: Record<string, string> = {
  rain: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" fill="none">
    <circle cx="150" cy="128" r="96" fill="#E6EEF7"/>
    <path d="M86 112a30 30 0 0 1 8-59 40 40 0 0 1 76-6 32 32 0 0 1 44 31 26 26 0 0 1-6 51H92a26 26 0 0 1-6-17z" fill="#2B4C6F"/>
    <path d="M104 70a26 26 0 0 1 30-16" stroke="#8DB6E3" stroke-width="6" stroke-linecap="round"/>
    <g stroke="#5B86B3" stroke-width="5" stroke-linecap="round"><path d="M104 150l-6 14M134 150l-6 14M164 150l-6 14M194 150l-6 14M119 176l-6 14M149 176l-6 14M179 176l-6 14"/></g>
    <path d="M206 200c0-22 18-40 40-40s40 18 40 40z" fill="#16845B"/><path d="M246 160v-6M246 200v18c0 5-6 5-6 0" stroke="#202A25" stroke-width="4" stroke-linecap="round"/>
    <path d="M222 200c0-8 5-16 10-20M262 200c0-8-5-16-10-20" stroke="#1E9A6B" stroke-width="3"/>
    <ellipse cx="70" cy="210" rx="34" ry="6" fill="#8DB6E3" opacity=".6"/><ellipse cx="160" cy="222" rx="22" ry="4" fill="#8DB6E3" opacity=".5"/>
  </svg>`,
  closed: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" fill="none">
    <circle cx="236" cy="54" r="22" fill="#F4C95D"/><circle cx="246" cy="46" r="20" fill="#22303F"/>
    <g fill="#EEF3F8"><circle cx="60" cy="40" r="2.5"/><circle cx="110" cy="24" r="2"/><circle cx="182" cy="34" r="2.5"/><circle cx="34" cy="86" r="2"/><circle cx="276" cy="104" r="2"/></g>
    <path d="M50 100h200v118H50z" fill="#F4F1EA"/>
    <path d="M40 84h220l-10 30H50z" fill="#16845B"/>
    <path d="M40 114c0 10 9 16 18 16s18-6 18-16c0 10 9 16 18 16s18-6 18-16c0 10 9 16 18 16s18-6 18-16c0 10 9 16 18 16s18-6 18-16c0 10 9 16 18 16s18-6 18-16c0 10 9 16 18 16s18-6 18-16" fill="#1E9A6B"/>
    <rect x="70" y="140" width="100" height="78" rx="4" fill="#C9D1CD"/>
    <path d="M70 152h100M70 164h100M70 176h100M70 188h100M70 200h100" stroke="#A9B3AE" stroke-width="3"/>
    <rect x="184" y="140" width="52" height="40" rx="6" fill="#B4C2D0"/>
    <path d="M98 166l22-18 22 18" stroke="#5B6661" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="88" y="164" width="64" height="28" rx="6" fill="#E45858"/>
    <path d="M100 178h40" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  farm: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" fill="none">
    <circle cx="232" cy="58" r="26" fill="#F4C95D"/>
    <path d="M0 150c60-30 120-34 180-20s90 10 120 0v110H0z" fill="#BFE6CF"/>
    <path d="M0 176c70-24 150-24 210-8 34 9 64 8 90 0v72H0z" fill="#7FCB9F"/>
    <path d="M20 196l60-22M50 214l80-30M100 232l90-36M170 240l80-32" stroke="#5CB383" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(78 92) scale(1.1)"><path d="M10 40h104l-10 44c-1 5-5 8-10 8H30c-5 0-9-3-10-8z" fill="#C8955A"/><path d="M16 56h92M20 72h84" stroke="#A8743E" stroke-width="4"/><rect x="4" y="34" width="116" height="10" rx="5" fill="#B5814A"/>
    <circle cx="34" cy="26" r="16" fill="#E3473A"/><circle cx="62" cy="20" r="18" fill="#348F51"/><circle cx="50" cy="12" r="9" fill="#2E8048"/><path d="M78 30l16-26 8 5-14 24z" fill="#F08A2C"/><circle cx="96" cy="28" r="13" fill="#B0466A"/></g>
  </svg>`,
  quality: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" fill="none">
    <circle cx="150" cy="120" r="96" fill="#DDF5E8"/>
    <path d="M150 40l62 22v46c0 40-26 70-62 84-36-14-62-44-62-84V62z" fill="#16845B"/>
    <path d="M150 56l48 17v35c0 31-20 55-48 67-28-12-48-36-48-67V73z" fill="#1E9A6B"/>
    <path d="M124 116l18 18 34-38" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="62" cy="178" r="22" fill="#E3473A"/><path d="M62 156l4 6 7-2-4 6 6 4h-8l-3 6-3-6h-8l6-4-4-6 7 2z" fill="#2E9A5E"/>
    <circle cx="240" cy="70" r="18" fill="#F4D23C"/><circle cx="250" cy="182" r="16" fill="#348F51"/><circle cx="238" cy="176" r="10" fill="#2E8048"/>
  </svg>`,
  delivery: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" fill="none">
    <path d="M24 196h252" stroke="#C9D1CD" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 14"/>
    <path d="M30 120h40M14 140h50M36 160h30" stroke="#BFE6CF" stroke-width="6" stroke-linecap="round"/>
    <circle cx="104" cy="184" r="22" fill="#202A25"/><circle cx="104" cy="184" r="9" fill="#C9D1CD"/>
    <circle cx="228" cy="184" r="22" fill="#202A25"/><circle cx="228" cy="184" r="9" fill="#C9D1CD"/>
    <path d="M96 170c4-26 20-40 46-40h40l18 40H96z" fill="#16845B"/>
    <path d="M182 130l26-28h14" stroke="#202A25" stroke-width="7" stroke-linecap="round"/>
    <path d="M200 170l14-40h18c10 0 18 8 18 18v22z" fill="#1E9A6B"/>
    <rect x="92" y="84" width="64" height="52" rx="10" fill="#F4C95D"/><path d="M92 102h64" stroke="#E0AE2E" stroke-width="4"/>
    <path d="M112 84c0-14 24-14 24 0" stroke="#E0AE2E" stroke-width="4"/>
    <circle cx="170" cy="78" r="14" fill="#7A4E2D"/><path d="M152 132c0-22 8-38 22-38s18 12 18 24l-6 18z" fill="#202A25"/>
  </svg>`,
};
