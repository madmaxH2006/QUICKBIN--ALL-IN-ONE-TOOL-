import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  estimatePassphraseEntropy,
  estimatePasswordEntropy,
  estimateTokenEntropy,
  generatePassphrase,
  generatePassword,
  generateToken,
  PASSPHRASE_WORD_COUNT,
  type StrengthEstimate,
  type TokenFormat,
} from '../lib/securityUtils';

type GeneratorTab = 'password' | 'token' | 'passphrase';

const TONE_CLASSES: Record<StrengthEstimate['tone'], { text: string; bar: string }> = {
  red: { text: 'text-[#F87171]', bar: 'bg-[#F87171]' },
  yellow: { text: 'text-[#F4D35E]', bar: 'bg-[#F4D35E]' },
  purple: { text: 'text-[#9B7BFF]', bar: 'bg-[#9B7BFF]' },
  green: { text: 'text-[#B8F36B]', bar: 'bg-[#B8F36B]' },
};

export function PasswordGeneratorTool() {
  const [tab, setTab] = useState<GeneratorTab>('password');
  const [batchCount, setBatchCount] = useState<1 | 5>(1);

  // Password options
  const [length, setLength] = useState(18);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);

  // Token options
  const [tokenFormat, setTokenFormat] = useState<TokenFormat>('hex');
  const [tokenBytes, setTokenBytes] = useState<16 | 24 | 32 | 48 | 64>(32);
  const [tokenPrefix, setTokenPrefix] = useState('');

  // Passphrase options
  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState<'-' | ' ' | '_' | '.'>('-');
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);

  const [values, setValues] = useState<string[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | 'all' | null>(null);

  const hasPasswordCharset = uppercase || lowercase || digits || symbols;

  const strength = useMemo<StrengthEstimate>(() => {
    if (tab === 'password') {
      return estimatePasswordEntropy({
        length,
        uppercase,
        lowercase,
        digits,
        symbols,
        excludeAmbiguous,
      });
    }
    if (tab === 'token') {
      return estimateTokenEntropy({
        format: tokenFormat,
        bytes: tokenBytes,
        prefix: tokenPrefix,
      });
    }
    return estimatePassphraseEntropy({
      words: wordCount,
      separator,
      capitalize,
      includeNumber,
    });
  }, [
    tab,
    length,
    uppercase,
    lowercase,
    digits,
    symbols,
    excludeAmbiguous,
    tokenFormat,
    tokenBytes,
    tokenPrefix,
    wordCount,
    separator,
    capitalize,
    includeNumber,
  ]);

  const regenerate = useCallback(() => {
    const next: string[] = [];
    if (tab === 'password') {
      if (!hasPasswordCharset) {
        setValues([]);
        return;
      }
      for (let i = 0; i < batchCount; i++) {
        next.push(
          generatePassword({
            length,
            uppercase,
            lowercase,
            digits,
            symbols,
            excludeAmbiguous,
          })
        );
      }
    } else if (tab === 'token') {
      for (let i = 0; i < batchCount; i++) {
        next.push(
          generateToken({
            format: tokenFormat,
            bytes: tokenBytes,
            prefix: tokenPrefix,
          })
        );
      }
    } else {
      for (let i = 0; i < batchCount; i++) {
        next.push(
          generatePassphrase({
            words: wordCount,
            separator,
            capitalize,
            includeNumber,
          })
        );
      }
    }
    setValues(next);
    setCopiedIndex(null);
  }, [
    tab,
    batchCount,
    hasPasswordCharset,
    length,
    uppercase,
    lowercase,
    digits,
    symbols,
    excludeAmbiguous,
    tokenFormat,
    tokenBytes,
    tokenPrefix,
    wordCount,
    separator,
    capitalize,
    includeNumber,
  ]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const handleCopy = async (text: string, marker: number | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(marker);
      window.setTimeout(() => {
        setCopiedIndex((prev) => (prev === marker ? null : prev));
      }, 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const toneStyle = TONE_CLASSES[strength.tone];
  const strengthPct = Math.max(6, Math.min(100, Math.round((strength.bits / 128) * 100)));

  return (
    <div className="space-y-5">
      {/* Mode tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-md bg-[#131318] border border-[#292932] p-1 gap-1"
          role="tablist"
          aria-label="Generator type"
        >
          {(
            [
              { id: 'password', label: 'Password' },
              { id: 'token', label: 'Token / API Key' },
              { id: 'passphrase', label: 'Passphrase' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`h-8 px-3.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#9B7BFF] text-[#0B0B0D]'
                  : 'text-[#92929E] hover:text-[#F4F4F5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-2 text-xs text-[#92929E]">
          <span>Generate:</span>
          {([1, 5] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setBatchCount(n)}
              className={`h-8 px-2.5 rounded border font-mono tabular-nums cursor-pointer transition-colors ${
                batchCount === n
                  ? 'bg-[#191920] border-[#9B7BFF] text-[#F4F4F5]'
                  : 'bg-[#131318] border-[#292932] text-[#92929E] hover:text-[#F4F4F5]'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Output box */}
      <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-4">
        {values.length > 0 ? (
          <div className="space-y-2.5">
            {values.map((val, idx) => (
              <div
                key={`${idx}-${val.slice(0, 8)}`}
                className="flex items-center justify-between gap-3 rounded-md bg-[#0B0B0D] border border-[#292932] px-3.5 py-3"
              >
                <code className="font-mono text-sm sm:text-[15px] text-[#F4F4F5] break-all select-all flex-1">
                  {val}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(val, idx)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/60 text-xs text-[#F4F4F5] shrink-0 cursor-pointer transition-colors"
                >
                  {copiedIndex === idx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#92929E]" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#F4D35E] py-4 text-center">
            Enable at least one character type below to generate a password.
          </p>
        )}

        {/* Strength + actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#292932]">
          <div className="flex-1 max-w-sm space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className={`font-medium ${toneStyle.text}`}>{strength.label}</span>
              <span className="font-mono tabular-nums text-[#92929E]">
                ~{strength.bits} bits entropy
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#191920] overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${toneStyle.bar}`}
                style={{ width: `${strengthPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {values.length > 1 && (
              <button
                type="button"
                onClick={() => void handleCopy(values.join('\n'), 'all')}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#191920] border border-[#292932] hover:border-[#393946] text-xs font-medium text-[#F4F4F5] cursor-pointer"
              >
                {copiedIndex === 'all' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
                    Copied all
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy all
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={regenerate}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-xs font-semibold cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Regenerate
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-4">
        {tab === 'password' && (
          <>
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#92929E]">Password length</span>
                <span className="font-mono tabular-nums text-[#F4F4F5] text-sm font-semibold">
                  {length} characters
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="w-full accent-[#9B7BFF]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {[
                { label: 'Uppercase (A–Z)', checked: uppercase, set: setUppercase },
                { label: 'Lowercase (a–z)', checked: lowercase, set: setLowercase },
                { label: 'Numbers (0–9)', checked: digits, set: setDigits },
                { label: 'Symbols (!@#$%...)', checked: symbols, set: setSymbols },
                {
                  label: 'Avoid look-alikes (0, O, 1, l, I)',
                  checked: excludeAmbiguous,
                  set: setExcludeAmbiguous,
                },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="inline-flex items-center gap-2.5 px-3 py-2.5 rounded-md bg-[#191920] border border-[#292932] text-xs text-[#F4F4F5] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="accent-[#9B7BFF]"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </>
        )}

        {tab === 'token' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[#92929E]">Format</span>
              <select
                value={tokenFormat}
                onChange={(e) => setTokenFormat(e.target.value as TokenFormat)}
                className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
              >
                <option value="hex">Hexadecimal (0–9, a–f)</option>
                <option value="base64url">Base64URL (URL-safe)</option>
                <option value="alphanumeric">Alphanumeric (A–Z, 0–9)</option>
                <option value="uuid">UUID v4</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#92929E]">Entropy size</span>
              <select
                value={tokenBytes}
                disabled={tokenFormat === 'uuid'}
                onChange={(e) => setTokenBytes(Number(e.target.value) as 16 | 24 | 32 | 48 | 64)}
                className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] disabled:opacity-50 focus:outline-none focus:border-[#9B7BFF]"
              >
                <option value={16}>16 bytes (128-bit)</option>
                <option value={24}>24 bytes (192-bit)</option>
                <option value={32}>32 bytes (256-bit)</option>
                <option value={48}>48 bytes (384-bit)</option>
                <option value={64}>64 bytes (512-bit)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#92929E]">Optional prefix</span>
              <input
                type="text"
                value={tokenPrefix}
                onChange={(e) => setTokenPrefix(e.target.value)}
                placeholder="e.g. sk_live_ or app_"
                className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm font-mono text-[#F4F4F5] placeholder:text-[#6E6E7A] focus:outline-none focus:border-[#9B7BFF]"
              />
            </label>
          </div>
        )}

        {tab === 'passphrase' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#92929E]">Word count</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">{wordCount} words</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={wordCount}
                  onChange={(e) => setWordCount(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Separator</span>
                <select
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value as '-' | ' ' | '_' | '.')}
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  <option value="-">Hyphen (-)</option>
                  <option value=" ">Space ( )</option>
                  <option value="_">Underscore (_)</option>
                  <option value=".">Dot (.)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={capitalize}
                  onChange={(e) => setCapitalize(e.target.checked)}
                  className="accent-[#9B7BFF]"
                />
                Capitalize each word
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNumber}
                  onChange={(e) => setIncludeNumber(e.target.checked)}
                  className="accent-[#9B7BFF]"
                />
                Include a random 2-digit number
              </label>
              <span className="text-[11px] text-[#6E6E7A] font-mono tabular-nums">
                {PASSPHRASE_WORD_COUNT}-word local list
              </span>
            </div>
          </>
        )}
      </div>

      <p className="flex items-start gap-2 text-xs text-[#92929E]">
        <ShieldCheck className="w-4 h-4 text-[#B8F36B] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Generated strictly inside your browser with Web Crypto (<code className="font-mono text-[#F4F4F5]">crypto.getRandomValues</code>). Nothing is logged, stored, or sent over the network.
        </span>
      </p>
    </div>
  );
}
