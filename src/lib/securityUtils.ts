/**
 * Pure cryptographic random helpers for Password & Token Generator.
 * Uses the Web Crypto API with rejection sampling so every character is uniformly unbiased.
 * Zero DOM or Vite-only imports so this module runs identically in browsers and Node tests.
 */

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.?/~';
const AMBIGUOUS = new Set(['0', 'O', '1', 'l', 'I']);

const ALPHANUMERIC = `${UPPERCASE}${LOWERCASE}${DIGITS}`;

// Curated, easy-to-read everyday words for passphrases (zero obscure jargon).
const WORD_LIST = [
  'amber', 'anchor', 'apple', 'apron', 'arch', 'arrow', 'aspen', 'atlas',
  'badge', 'baker', 'bamboo', 'barn', 'basin', 'beacon', 'berry', 'birch',
  'blade', 'bloom', 'board', 'boulder', 'breeze', 'bridge', 'brook', 'brush',
  'cabin', 'cactus', 'canal', 'candle', 'canyon', 'canvas', 'cedar', 'chalk',
  'cherry', 'chisel', 'cider', 'circle', 'cliff', 'clock', 'cloud', 'clover',
  'cobalt', 'coffee', 'comet', 'compass', 'copper', 'coral', 'cotton', 'crane',
  'creek', 'crest', 'crisp', 'crown', 'crystal', 'daisy', 'dawn', 'delta',
  'desert', 'dimple', 'dollar', 'domino', 'dragon', 'drift', 'drum', 'dune',
  'eagle', 'earth', 'echo', 'ember', 'emerald', 'engine', 'fable', 'falcon',
  'feather', 'fennel', 'fern', 'field', 'finch', 'flame', 'flint', 'flora',
  'forest', 'fossil', 'fox', 'frost', 'garden', 'garnet', 'geyser', 'ginger',
  'glacier', 'globe', 'grain', 'granite', 'grape', 'gravel', 'grove', 'harbor',
  'harvest', 'haven', 'hazel', 'heather', 'helmet', 'heron', 'hill', 'hollow',
  'honey', 'horizon', 'icicle', 'indigo', 'ink', 'island', 'ivory', 'jacket',
  'jade', 'jasper', 'jigsaw', 'juniper', 'kayak', 'kettle', 'key', 'kindle',
  'kite', 'knoll', 'ladder', 'lagoon', 'lantern', 'larch', 'lark', 'laurel',
  'lemon', 'lichen', 'lilac', 'linen', 'lizard', 'locket', 'lotus', 'lunar',
  'magnet', 'mango', 'maple', 'marble', 'meadow', 'melon', 'mesa', 'mint',
  'mirror', 'mist', 'monarch', 'moose', 'morning', 'moss', 'muffin', 'mulberry',
  'nectar', 'needle', 'nickel', 'nimbus', 'north', 'nutmeg', 'oak', 'oasis',
  'ocean', 'ochre', 'olive', 'onyx', 'opal', 'orange', 'orbit', 'orchid',
  'oriole', 'otter', 'owl', 'paddle', 'palace', 'paper', 'parade', 'pebble',
  'pencil', 'pepper', 'petal', 'pewter', 'piano', 'pine', 'pixel', 'planet',
  'plum', 'pocket', 'poplar', 'porch', 'portal', 'prairie', 'prism', 'quartz',
  'quilt', 'rabbit', 'radar', 'radish', 'rain', 'ranch', 'raven', 'reed',
  'ribbon', 'ridge', 'ripple', 'river', 'robin', 'rocket', 'rosemary', 'rowan',
  'ruby', 'saddle', 'saffron', 'sage', 'sailor', 'salmon', 'sand', 'saturn',
  'scarf', 'school', 'scroll', 'shell', 'shield', 'silver', 'sketch', 'slate',
  'smoke', 'snow', 'solar', 'sorrel', 'spark', 'sparrow', 'spice', 'spruce',
  'stable', 'star', 'steel', 'stone', 'storm', 'stream', 'sugar', 'summit',
  'sunset', 'swift', 'table', 'tango', 'teal', 'temple', 'thistle', 'thrush',
  'thunder', 'thyme', 'ticket', 'timber', 'toast', 'topaz', 'tower', 'trail',
  'tray', 'trolley', 'tulip', 'tunnel', 'turtle', 'umber', 'valley', 'velvet',
  'veranda', 'violin', 'voyage', 'walnut', 'waffle', 'water', 'willow', 'window',
  'winter', 'wizard', 'wombat', 'wood', 'wrench', 'yarrow', 'zenith', 'zephyr',
];

function getCrypto(): Crypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.getRandomValues) {
    throw new Error('Secure random number generation (Web Crypto API) is unavailable in this environment.');
  }
  return globalThis.crypto;
}

/**
 * Returns a uniformly distributed integer in [0, max) using rejection sampling.
 */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 0x100000000) {
    throw new Error('randomInt requires an integer max between 1 and 2^32.');
  }
  if (max === 1) return 0;
  const cryptoApi = getCrypto();
  const range = 0x100000000;
  const limit = Math.floor(range / max) * max;
  const buf = new Uint32Array(1);
  let value: number;
  do {
    cryptoApi.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  getCrypto().getRandomValues(bytes);
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function filterAmbiguous(chars: string, exclude: boolean): string {
  if (!exclude) return chars;
  return Array.from(chars)
    .filter((ch) => !AMBIGUOUS.has(ch))
    .join('');
}

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export function getPasswordPool(options: PasswordOptions): { pool: string; pools: string[] } {
  const pools: string[] = [];
  if (options.lowercase) pools.push(filterAmbiguous(LOWERCASE, options.excludeAmbiguous));
  if (options.uppercase) pools.push(filterAmbiguous(UPPERCASE, options.excludeAmbiguous));
  if (options.digits) pools.push(filterAmbiguous(DIGITS, options.excludeAmbiguous));
  if (options.symbols) pools.push(filterAmbiguous(SYMBOLS, options.excludeAmbiguous));
  const nonEmpty = pools.filter((p) => p.length > 0);
  return { pool: nonEmpty.join(''), pools: nonEmpty };
}

export function generatePassword(options: PasswordOptions): string {
  const { pool, pools } = getPasswordPool(options);
  if (!pool) {
    throw new Error('Select at least one character type.');
  }
  const length = Math.max(4, Math.min(128, Math.round(options.length)));

  // Guarantee at least one character from each enabled set when length permits
  const chars: string[] = [];
  for (const set of pools) {
    if (chars.length < length) {
      chars.push(set[randomInt(set.length)]);
    }
  }
  while (chars.length < length) {
    chars.push(pool[randomInt(pool.length)]);
  }

  // Fisher-Yates shuffle with unbiased randomInt
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export type TokenFormat = 'hex' | 'base64url' | 'uuid' | 'alphanumeric';

export interface TokenOptions {
  format: TokenFormat;
  bytes: 16 | 24 | 32 | 48 | 64;
  prefix?: string;
}

export function generateToken(options: TokenOptions): string {
  const cleanPrefix = (options.prefix ?? '').trim();
  if (options.format === 'uuid') {
    const cryptoApi = getCrypto();
    const id =
      typeof cryptoApi.randomUUID === 'function'
        ? cryptoApi.randomUUID()
        : (() => {
            const b = randomBytes(16);
            b[6] = (b[6] & 0x0f) | 0x40;
            b[8] = (b[8] & 0x3f) | 0x80;
            const hex = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
            return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
          })();
    return `${cleanPrefix}${id}`;
  }

  if (options.format === 'hex') {
    const raw = Array.from(randomBytes(options.bytes), (b) => b.toString(16).padStart(2, '0')).join('');
    return `${cleanPrefix}${raw}`;
  }

  if (options.format === 'base64url') {
    return `${cleanPrefix}${bytesToBase64Url(randomBytes(options.bytes))}`;
  }

  // alphanumeric: match approximately the same bit strength as `bytes`
  const targetChars = Math.max(12, Math.ceil((options.bytes * 8) / Math.log2(ALPHANUMERIC.length)));
  let out = '';
  for (let i = 0; i < targetChars; i++) {
    out += ALPHANUMERIC[randomInt(ALPHANUMERIC.length)];
  }
  return `${cleanPrefix}${out}`;
}

export interface PassphraseOptions {
  words: number;
  separator: '-' | ' ' | '_' | '.';
  capitalize: boolean;
  includeNumber: boolean;
}

export function generatePassphrase(options: PassphraseOptions): string {
  const count = Math.max(3, Math.min(10, Math.round(options.words)));
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = WORD_LIST[randomInt(WORD_LIST.length)];
    picked.push(options.capitalize ? raw[0].toUpperCase() + raw.slice(1) : raw);
  }
  if (options.includeNumber) {
    const num = randomInt(90) + 10;
    const idx = randomInt(picked.length);
    picked[idx] = `${picked[idx]}${num}`;
  }
  return picked.join(options.separator);
}

export interface StrengthEstimate {
  bits: number;
  label: 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  tone: 'red' | 'yellow' | 'purple' | 'green';
}

export function classifyEntropy(bits: number): StrengthEstimate {
  const rounded = Math.max(0, Math.round(bits));
  if (rounded < 45) return { bits: rounded, label: 'Weak', tone: 'red' };
  if (rounded < 65) return { bits: rounded, label: 'Fair', tone: 'yellow' };
  if (rounded < 90) return { bits: rounded, label: 'Strong', tone: 'purple' };
  return { bits: rounded, label: 'Very strong', tone: 'green' };
}

export function estimatePasswordEntropy(options: PasswordOptions): StrengthEstimate {
  const { pool } = getPasswordPool(options);
  if (!pool) return classifyEntropy(0);
  return classifyEntropy(Math.round(options.length) * Math.log2(pool.length));
}

export function estimateTokenEntropy(options: TokenOptions): StrengthEstimate {
  if (options.format === 'uuid') return classifyEntropy(122);
  if (options.format === 'alphanumeric') {
    const chars = Math.max(12, Math.ceil((options.bytes * 8) / Math.log2(ALPHANUMERIC.length)));
    return classifyEntropy(chars * Math.log2(ALPHANUMERIC.length));
  }
  return classifyEntropy(options.bytes * 8);
}

export function estimatePassphraseEntropy(options: PassphraseOptions): StrengthEstimate {
  const wordBits = Math.max(3, Math.min(10, Math.round(options.words))) * Math.log2(WORD_LIST.length);
  const numberBits = options.includeNumber ? Math.log2(90 * Math.max(3, Math.round(options.words))) : 0;
  return classifyEntropy(wordBits + numberBits);
}

export const PASSPHRASE_WORD_COUNT = WORD_LIST.length;
