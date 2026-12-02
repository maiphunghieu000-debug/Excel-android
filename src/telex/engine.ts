/**
 * 1:1 TypeScript mirror of `android-overlay/apps/gridcraft-android/src/telex.rs`.
 * Powers both automated unit tests and the live hardware-keyboard verification workbench.
 */

export interface TelexConfig {
  enabled: boolean;
  modernTone: boolean;
  smartW: boolean;
  formulaAutoBypass: boolean;
}

export const DEFAULT_TELEX_CONFIG: TelexConfig = {
  enabled: true,
  modernTone: true,
  smartW: true,
  formulaAutoBypass: true,
};

export interface KeyDiff {
  backspaces: number;
  insert: string;
  bypassedFormula: boolean;
}

interface VowelInfo {
  kind: number;
  tone: number;
  upper: boolean;
}

const VOWEL_TABLE: readonly (readonly string[])[] = [
  ['a', 'á', 'à', 'ả', 'ã', 'ạ'], // 0: a
  ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'], // 1: ă
  ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'], // 2: â
  ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'], // 3: e
  ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'], // 4: ê
  ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'], // 5: i
  ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'], // 6: o
  ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'], // 7: ô
  ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'], // 8: ơ
  ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'], // 9: u
  ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'], // 10: ư
  ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'], // 11: y
];

const VOWEL_TABLE_UPPER: readonly (readonly string[])[] = [
  ['A', 'Á', 'À', 'Ả', 'Ã', 'Ạ'],
  ['Ă', 'Ắ', 'Ằ', 'Ẳ', 'Ẵ', 'Ặ'],
  ['Â', 'Ấ', 'Ầ', 'Ẩ', 'Ẫ', 'Ậ'],
  ['E', 'É', 'È', 'Ẻ', 'Ẽ', 'Ẹ'],
  ['Ê', 'Ế', 'Ề', 'Ể', 'Ễ', 'Ệ'],
  ['I', 'Í', 'Ì', 'Ỉ', 'Ĩ', 'Ị'],
  ['O', 'Ó', 'Ò', 'Ỏ', 'Õ', 'Ọ'],
  ['Ô', 'Ố', 'Ồ', 'Ổ', 'Ỗ', 'Ộ'],
  ['Ơ', 'Ớ', 'Ờ', 'Ở', 'Ỡ', 'Ợ'],
  ['U', 'Ú', 'Ù', 'Ủ', 'Ũ', 'Ụ'],
  ['Ư', 'Ứ', 'Ừ', 'Ử', 'Ữ', 'Ự'],
  ['Y', 'Ý', 'Ỳ', 'Ỷ', 'Ỹ', 'Ỵ'],
];

const V_A = 0;
const V_AW = 1;
const V_AA = 2;
const V_E = 3;
const V_EE = 4;
const V_I = 5;
const V_O = 6;
const V_OO = 7;
const V_OW = 8;
const V_U = 9;
const V_UW = 10;

function parseVowel(c: string): VowelInfo | null {
  for (let kind = 0; kind < VOWEL_TABLE.length; kind++) {
    const tone = VOWEL_TABLE[kind].indexOf(c);
    if (tone !== -1) return { kind, tone, upper: false };
  }
  for (let kind = 0; kind < VOWEL_TABLE_UPPER.length; kind++) {
    const tone = VOWEL_TABLE_UPPER[kind].indexOf(c);
    if (tone !== -1) return { kind, tone, upper: true };
  }
  return null;
}

function composeVowel(info: VowelInfo): string {
  return info.upper
    ? VOWEL_TABLE_UPPER[info.kind][info.tone]
    : VOWEL_TABLE[info.kind][info.tone];
}

function isShapedVowel(kind: number): boolean {
  return (
    kind === V_AW ||
    kind === V_AA ||
    kind === V_EE ||
    kind === V_OO ||
    kind === V_OW ||
    kind === V_UW
  );
}

function isAsciiAlpha(ch: string): boolean {
  return ch.length === 1 && ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'));
}

function toneFromKey(lower: string): number | null {
  switch (lower) {
    case 'z':
      return 0;
    case 's':
      return 1;
    case 'f':
      return 2;
    case 'r':
      return 3;
    case 'x':
      return 4;
    case 'j':
      return 5;
    default:
      return null;
  }
}

function currentTone(word: string[]): number {
  for (const c of word) {
    const v = parseVowel(c);
    if (v && v.tone !== 0) return v.tone;
  }
  return 0;
}

function stripAllTones(word: string[]): void {
  for (let i = 0; i < word.length; i++) {
    const v = parseVowel(word[i]);
    if (v && v.tone !== 0) {
      word[i] = composeVowel({ ...v, tone: 0 });
    }
  }
}

function vowelNucleusIndices(word: string[]): number[] {
  const indices: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (parseVowel(word[i])) indices.push(i);
  }
  if (indices.length >= 2) {
    const first = indices[0];
    if (first >= 1) {
      const prev = word[first - 1].toLowerCase();
      const v0 = parseVowel(word[first])?.kind;
      if ((prev === 'q' && v0 === V_U) || (prev === 'g' && v0 === V_I)) {
        indices.shift();
      }
    }
  }
  return indices;
}

function pickToneIndex(word: string[], modernTone: boolean): number | null {
  const nucleus = vowelNucleusIndices(word);
  if (nucleus.length === 0) return null;

  const shaped = nucleus.filter((i) => {
    const v = parseVowel(word[i]);
    return v !== null && isShapedVowel(v.kind);
  });
  if (shaped.length >= 2) {
    const owIdx = shaped.find((i) => parseVowel(word[i])?.kind === V_OW);
    return owIdx ?? shaped[shaped.length - 1];
  }
  if (shaped.length === 1) return shaped[0];
  if (nucleus.length === 1) return nucleus[0];
  if (nucleus.length >= 3) return nucleus[1];

  const i0 = nucleus[0];
  const i1 = nucleus[1];
  const hasCoda = i1 + 1 < word.length;
  if (hasCoda) return i1;

  const k0 = parseVowel(word[i0])?.kind;
  const k1 = parseVowel(word[i1])?.kind;
  const isOaOeUy =
    (k0 === V_O && k1 === V_A) ||
    (k0 === V_O && k1 === V_E) ||
    (k0 === V_U && k1 === 11);

  return isOaOeUy && modernTone ? i1 : i0;
}

function repositionExistingTone(word: string[], modernTone: boolean): string[] | null {
  const tone = currentTone(word);
  if (tone === 0) return null;
  const target = pickToneIndex(word, modernTone);
  if (target === null) return null;
  const next = [...word];
  stripAllTones(next);
  const v = parseVowel(next[target]);
  if (v) {
    next[target] = composeVowel({ ...v, tone });
  }
  const changed = next.some((ch, idx) => ch !== word[idx]);
  return changed ? next : null;
}

function computeDiff(oldWord: string[], newWord: string[]): KeyDiff {
  let common = 0;
  while (
    common < oldWord.length &&
    common < newWord.length &&
    oldWord[common] === newWord[common]
  ) {
    common++;
  }
  return {
    backspaces: oldWord.length - common,
    insert: newWord.slice(common).join(''),
    bypassedFormula: false,
  };
}

export function shouldBypassFormula(text: string, caretChars: number): boolean {
  if (!text.startsWith('=')) return false;
  let quotes = 0;
  const chars = Array.from(text).slice(0, caretChars);
  for (const c of chars) {
    if (c === '"') quotes++;
  }
  return quotes % 2 === 0;
}

const VALID_CODAS = new Set(['', 'c', 'ch', 'm', 'n', 'ng', 'nh', 'p', 't']);

function isValidVietnameseRhyme(word: string[]): boolean {
  const nucleus = vowelNucleusIndices(word);
  if (nucleus.length === 0) return false;
  for (let i = 1; i < nucleus.length; i++) {
    if (nucleus[i] !== nucleus[i - 1] + 1) return false;
  }
  const lastVowel = nucleus[nucleus.length - 1];
  const coda = word
    .slice(lastVowel + 1)
    .join('')
    .toLowerCase();
  return VALID_CODAS.has(coda);
}

export class TelexEngine {
  public config: TelexConfig;
  private word: string[] = [];
  private escaped = false;

  constructor(config: Partial<TelexConfig> = {}) {
    this.config = { ...DEFAULT_TELEX_CONFIG, ...config };
  }

  public reset(): void {
    this.word = [];
    this.escaped = false;
  }

  public onBackspace(): void {
    this.word.pop();
    if (this.word.length === 0) {
      this.escaped = false;
    }
  }

  public currentWord(): string {
    return this.word.join('');
  }

  public feedChar(ch: string, contextText?: string, caretChars?: number): KeyDiff {
    if (
      this.config.formulaAutoBypass &&
      contextText !== undefined &&
      shouldBypassFormula(contextText, caretChars ?? Array.from(contextText).length)
    ) {
      this.reset();
      return { backspaces: 0, insert: ch, bypassedFormula: true };
    }

    if (!this.config.enabled || !isAsciiAlpha(ch)) {
      this.reset();
      return { backspaces: 0, insert: ch, bypassedFormula: false };
    }

    if (this.word.length >= 12) {
      this.reset();
      this.word.push(ch);
      return { backspaces: 0, insert: ch, bypassedFormula: false };
    }

    const oldWord = [...this.word];
    if (this.escaped) {
      this.word.push(ch);
      return { backspaces: 0, insert: ch, bypassedFormula: false };
    }

    const transformed = this.tryTransform(ch);
    if (transformed) {
      this.word = transformed.nextWord;
      this.escaped = transformed.didEscape;
      return computeDiff(oldWord, this.word);
    }

    this.word.push(ch);
    if (currentTone(this.word) !== 0) {
      const repositioned = repositionExistingTone(this.word, this.config.modernTone);
      if (repositioned) {
        this.word = repositioned;
        return computeDiff(oldWord, this.word);
      }
    }

    return { backspaces: 0, insert: ch, bypassedFormula: false };
  }

  private tryTransform(ch: string): { nextWord: string[]; didEscape: boolean } | null {
    const lower = ch.toLowerCase();

    const tone = toneFromKey(lower);
    if (tone !== null) {
      return this.applyToneKey(ch, tone);
    }
    if (lower === 'd') {
      return this.applyDKey(ch);
    }
    if (lower === 'a' || lower === 'e' || lower === 'o') {
      return this.applyCircumflexKey(ch, lower);
    }
    if (lower === 'w') {
      return this.applyWKey(ch);
    }
    return null;
  }

  private applyToneKey(rawCh: string, tone: number): { nextWord: string[]; didEscape: boolean } | null {
    if (this.word.length === 0 || !isValidVietnameseRhyme(this.word)) return null;
    const existing = currentTone(this.word);

    if (tone === 0) {
      if (existing === 0) return null;
      const next = [...this.word];
      stripAllTones(next);
      return { nextWord: next, didEscape: false };
    }

    if (existing === tone) {
      const next = [...this.word];
      stripAllTones(next);
      next.push(rawCh);
      return { nextWord: next, didEscape: true };
    }

    const target = pickToneIndex(this.word, this.config.modernTone);
    if (target === null) return null;
    const next = [...this.word];
    stripAllTones(next);
    const v = parseVowel(next[target]);
    if (!v) return null;
    next[target] = composeVowel({ ...v, tone });
    return { nextWord: next, didEscape: false };
  }

  private applyDKey(rawCh: string): { nextWord: string[]; didEscape: boolean } | null {
    if (this.word.length === 0) return null;
    if (
      this.word.length > 1 &&
      this.word.some((c) => parseVowel(c) !== null) &&
      !isValidVietnameseRhyme(this.word)
    ) {
      return null;
    }
    const first = this.word[0];
    if (first === 'd' || first === 'D') {
      const next = [...this.word];
      next[0] = first === 'D' ? 'Đ' : 'đ';
      return { nextWord: next, didEscape: false };
    }
    if (first === 'đ' || first === 'Đ') {
      const next = [...this.word];
      next[0] = first === 'Đ' ? 'D' : 'd';
      next.push(rawCh);
      return { nextWord: next, didEscape: true };
    }
    return null;
  }

  private applyCircumflexKey(
    rawCh: string,
    lower: string
  ): { nextWord: string[]; didEscape: boolean } | null {
    if (!isValidVietnameseRhyme(this.word)) return null;
    const plainKind = lower === 'a' ? V_A : lower === 'e' ? V_E : V_O;
    const circKind = lower === 'a' ? V_AA : lower === 'e' ? V_EE : V_OO;

    for (let i = this.word.length - 1; i >= 0; i--) {
      const v = parseVowel(this.word[i]);
      if (v && v.kind === circKind) {
        const next = [...this.word];
        next[i] = composeVowel({ ...v, kind: plainKind });
        next.push(rawCh);
        return { nextWord: next, didEscape: true };
      }
    }

    for (let i = this.word.length - 1; i >= 0; i--) {
      const v = parseVowel(this.word[i]);
      if (v && v.kind === plainKind) {
        const next = [...this.word];
        next[i] = composeVowel({ ...v, kind: circKind });
        return { nextWord: next, didEscape: false };
      }
    }

    return null;
  }

  private applyWKey(rawCh: string): { nextWord: string[]; didEscape: boolean } | null {
    const hasVowel = this.word.some((c) => parseVowel(c) !== null);
    if (hasVowel && !isValidVietnameseRhyme(this.word)) return null;

    // 1. Undo `ươ + w -> uow`
    for (let i = 0; i < this.word.length - 1; i++) {
      const a = parseVowel(this.word[i]);
      const b = parseVowel(this.word[i + 1]);
      if (a && b && a.kind === V_UW && b.kind === V_OW) {
        const next = [...this.word];
        next[i] = composeVowel({ ...a, kind: V_U });
        next[i + 1] = composeVowel({ ...b, kind: V_O });
        next.push(rawCh);
        return { nextWord: next, didEscape: true };
      }
    }

    // 2. Compound `uo + w -> ươ`
    for (let i = 0; i < this.word.length - 1; i++) {
      const a = parseVowel(this.word[i]);
      const b = parseVowel(this.word[i + 1]);
      const isUo =
        a &&
        b &&
        ((a.kind === V_U && b.kind === V_O) ||
          (a.kind === V_UW && b.kind === V_O) ||
          (a.kind === V_U && b.kind === V_OW));
      if (isUo) {
        const precededByQ = i >= 1 && this.word[i - 1].toLowerCase() === 'q';
        if (!precededByQ) {
          let next = [...this.word];
          const tone = Math.max(a.tone, b.tone);
          next[i] = composeVowel({ ...a, kind: V_UW, tone: 0 });
          next[i + 1] = composeVowel({ ...b, kind: V_OW, tone });
          const rep = repositionExistingTone(next, this.config.modernTone);
          if (rep) next = rep;
          return { nextWord: next, didEscape: false };
        }
      }
    }

    // 3. Undo single horn/breve
    for (let i = this.word.length - 1; i >= 0; i--) {
      const v = parseVowel(this.word[i]);
      if (v && (v.kind === V_AW || v.kind === V_OW || v.kind === V_UW)) {
        if (v.kind === V_UW && this.word.length === 1 && this.config.smartW) {
          return { nextWord: [rawCh], didEscape: true };
        }
        const next = [...this.word];
        const plain = v.kind === V_AW ? V_A : v.kind === V_OW ? V_O : V_U;
        next[i] = composeVowel({ ...v, kind: plain });
        next.push(rawCh);
        return { nextWord: next, didEscape: true };
      }
    }

    // 4. Single horn/breve upgrade
    for (let i = this.word.length - 1; i >= 0; i--) {
      const v = parseVowel(this.word[i]);
      if (v && (v.kind === V_A || v.kind === V_O || v.kind === V_U)) {
        if (i >= 1 && this.word[i - 1].toLowerCase() === 'q' && v.kind === V_U) {
          return null;
        }
        let next = [...this.word];
        const shaped = v.kind === V_A ? V_AW : v.kind === V_O ? V_OW : V_UW;
        next[i] = composeVowel({ ...v, kind: shaped });
        const rep = repositionExistingTone(next, this.config.modernTone);
        if (rep) next = rep;
        return { nextWord: next, didEscape: false };
      }
    }

    // 5. Standalone `w -> ư`
    if (this.config.smartW && !hasVowel) {
      const next = [...this.word, rawCh === 'W' ? 'Ư' : 'ư'];
      return { nextWord: next, didEscape: false };
    }

    return null;
  }
}

export interface SimulationStep {
  key: string;
  backspaces: number;
  insert: string;
  bypassedFormula: boolean;
  resultingText: string;
}

export function simulateTyping(
  rawSequence: string,
  config: Partial<TelexConfig> = {}
): { text: string; steps: SimulationStep[] } {
  const engine = new TelexEngine(config);
  const chars: string[] = [];
  const steps: SimulationStep[] = [];

  for (const ch of Array.from(rawSequence)) {
    const before = chars.join('');
    const diff = engine.feedChar(ch, before, chars.length);
    for (let i = 0; i < diff.backspaces; i++) {
      chars.pop();
    }
    chars.push(...Array.from(diff.insert));
    steps.push({
      key: ch,
      backspaces: diff.backspaces,
      insert: diff.insert,
      bypassedFormula: diff.bypassedFormula,
      resultingText: chars.join(''),
    });
  }

  return { text: chars.join(''), steps };
}
