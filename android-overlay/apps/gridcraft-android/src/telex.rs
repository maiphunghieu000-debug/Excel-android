//! Vietnamese Telex input processor tailored for GridCraft on Android tablets
//! with external (Bluetooth / USB / pogo-pin) hardware keyboards.
//!
//! Design goals:
//! - Zero-latency EVKey/Unikey-grade Telex composition directly on `egui::RawInput` events.
//! - Minimal-diff emission: computes the longest common character prefix between the previous
//!   syllable and the transformed syllable, emitting only the exact `Backspace` count + new
//!   UTF-8 suffix so cell editors, formula bars, and dialogs never flicker.
//! - Formula-aware auto-bypass: when editing a formula (`=...`), Telex pauses outside string
//!   literals so `=SUM`, `=IF`, `=OFFSET`, `=AVERAGE`, `=VLOOKUP`, `=DATEDIF` work untouched,
//!   and automatically resumes inside quoted Vietnamese strings (`"Đạt"`, `"Không đạt"`).
//! - Double-key escape (`ass` -> `as`, `off` -> `of`, `dd` + `d` -> `dd`, `ee` + `e` -> `ee`)
//!   for effortless mixed Vietnamese / English entry.
//! - Peaceful coexistence with Android software IMEs (Gboard / Laban Key): non-ASCII commits
//!   and `Event::Ime` events pass through unmodified and cleanly reset the local word buffer.

#![forbid(unsafe_code)]

use egui::{Event, Key, Modifiers, RawInput};

/// Configuration for the Vietnamese Telex processor.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TelexConfig {
    /// Master enable switch (toggleable at runtime with `Alt+Z` or `Ctrl+Space`).
    pub enabled: bool,
    /// Use modern Vietnamese tone placement (`hòa`, `khỏe`, `thủy`) when `true`,
    /// or classic placement (`hoà`, `khoẻ`, `thuỷ`) when `false`.
    pub modern_tone: bool,
    /// Convert standalone `w` into `ư` when not following `a`, `o`, or `u`.
    pub smart_w: bool,
    /// Automatically pause Telex inside Excel formulas (`=...`) outside `"..."` string literals.
    pub formula_auto_bypass: bool,
}

impl Default for TelexConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            modern_tone: true,
            smart_w: true,
            formula_auto_bypass: true,
        }
    }
}

/// Output of feeding a single ASCII character into the Telex state machine.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct KeyDiff {
    /// Number of characters before the caret to erase via `Key::Backspace`.
    pub backspaces: usize,
    /// Replacement UTF-8 text to insert via `Event::Text`.
    pub insert: String,
}

/// Pure, platform-independent Vietnamese Telex engine.
#[derive(Clone, Debug)]
pub struct TelexEngine {
    pub config: TelexConfig,
    /// Current syllable being composed (in Unicode characters).
    word: Vec<char>,
    /// Tracks whether the user just undid a Telex transformation on this syllable
    /// (e.g. `ass -> as`), preventing re-triggering on the next unrelated character.
    escaped: bool,
}

impl Default for TelexEngine {
    fn default() -> Self {
        Self::new(TelexConfig::default())
    }
}

impl TelexEngine {
    pub fn new(config: TelexConfig) -> Self {
        Self {
            config,
            word: Vec::with_capacity(16),
            escaped: false,
        }
    }

    /// Clears the current syllable buffer (call on word boundaries, cursor moves, clicks).
    pub fn reset(&mut self) {
        self.word.clear();
        self.escaped = false;
    }

    /// Handles a user `Backspace` keystroke so the internal syllable buffer stays synchronized.
    pub fn on_backspace(&mut self) {
        self.word.pop();
        if self.word.is_empty() {
            self.escaped = false;
        }
    }

    /// Current buffered syllable as a `String`.
    pub fn current_word(&self) -> String {
        self.word.iter().collect()
    }

    /// Returns whether Telex should be bypassed for the given cell/formula text at `caret_chars`.
    pub fn should_bypass_formula(text: &str, caret_chars: usize) -> bool {
        if !text.starts_with('=') {
            return false;
        }
        // Count double-quotes before the caret. Even count => formula syntax (bypass Telex).
        // Odd count => inside a string literal like `=IF(A1>0, "Đạt", ...)` (enable Telex).
        let quotes = text.chars().take(caret_chars).filter(|&c| c == '"').count();
        quotes % 2 == 0
    }

    /// Feeds one ASCII character from a hardware keyboard and returns the minimal diff to emit.
    pub fn feed_char(&mut self, ch: char) -> KeyDiff {
        if !self.config.enabled || !ch.is_ascii_alphabetic() {
            self.reset();
            return KeyDiff {
                backspaces: 0,
                insert: ch.to_string(),
            };
        }

        // Guard against excessively long non-Vietnamese tokens (e.g. URLs, identifiers).
        if self.word.len() >= 12 {
            self.reset();
            self.word.push(ch);
            return KeyDiff {
                backspaces: 0,
                insert: ch.to_string(),
            };
        }

        let old_word = self.word.clone();
        if self.escaped {
            self.word.push(ch);
            return KeyDiff {
                backspaces: 0,
                insert: ch.to_string(),
            };
        }

        if let Some((next_word, did_escape)) = self.try_transform(ch) {
            self.word = next_word;
            self.escaped = did_escape;
            return compute_diff(&old_word, &self.word);
        }

        // Plain append (and normalize tone position if a coda/vowel extended an already-toned word).
        self.word.push(ch);
        if has_any_tone(&self.word) {
            if let Some(repositioned) = reposition_existing_tone(&self.word, self.config.modern_tone) {
                self.word = repositioned;
                return compute_diff(&old_word, &self.word);
            }
        }

        KeyDiff {
            backspaces: 0,
            insert: ch.to_string(),
        }
    }

    /// Processes an `egui::RawInput` batch in place before `SheetApp` and `egui` widgets consume it.
    pub fn process_raw_input(
        &mut self,
        active_editor_text: Option<(&str, usize)>,
        raw: &mut RawInput,
    ) {
        let mut out = Vec::with_capacity(raw.events.len() + 4);
        let bypass_formula = self.config.formula_auto_bypass
            && active_editor_text
                .map(|(text, caret)| Self::should_bypass_formula(text, caret))
                .unwrap_or(false);

        if bypass_formula {
            self.reset();
        }

        // Check if any shortcut modifier is held in this frame's key events.
        let mut toggle_shortcut_consumed = false;

        for ev in std::mem::take(&mut raw.events) {
            match ev {
                // Toggle Telex on/off with Alt+Z or Ctrl+Space (classic Unikey/EVKey habit).
                Event::Key {
                    key: Key::Z,
                    pressed: true,
                    modifiers,
                    ..
                } if modifiers.alt && !modifiers.ctrl && !modifiers.command => {
                    self.config.enabled = !self.config.enabled;
                    self.reset();
                    toggle_shortcut_consumed = true;
                    continue;
                }
                Event::Key {
                    key: Key::Space,
                    pressed: true,
                    modifiers,
                    ..
                } if modifiers.ctrl && !modifiers.alt && !modifiers.shift => {
                    self.config.enabled = !self.config.enabled;
                    self.reset();
                    toggle_shortcut_consumed = true;
                    continue;
                }

                // Track Backspace so internal word buffer mirrors edited cell text.
                Event::Key {
                    key: Key::Backspace,
                    pressed: true,
                    modifiers,
                    ..
                } if !modifiers.ctrl && !modifiers.command && !modifiers.alt => {
                    self.on_backspace();
                    out.push(ev);
                }

                // Navigation, confirmation, or shortcut keys reset the active syllable buffer.
                Event::Key {
                    key,
                    pressed: true,
                    modifiers,
                    ..
                } => {
                    if modifiers.ctrl
                        || modifiers.command
                        || modifiers.alt
                        || matches!(
                            key,
                            Key::Enter
                                | Key::Tab
                                | Key::Escape
                                | Key::Space
                                | Key::Delete
                                | Key::ArrowLeft
                                | Key::ArrowRight
                                | Key::ArrowUp
                                | Key::ArrowDown
                                | Key::Home
                                | Key::End
                                | Key::PageUp
                                | Key::PageDown
                        )
                    {
                        self.reset();
                    }
                    out.push(ev);
                }

                // Pointer clicks or software IME commits reset the hardware Telex buffer.
                Event::PointerButton { pressed: true, .. }
                | Event::Ime(_)
                | Event::Paste(_)
                | Event::Cut => {
                    self.reset();
                    out.push(ev);
                }

                Event::Text(text) => {
                    if toggle_shortcut_consumed {
                        toggle_shortcut_consumed = false;
                        continue;
                    }
                    // Only intercept single ASCII characters (typical hardware keyboard events).
                    // Multi-character or already-Unicode strings come from Android soft IMEs.
                    let mut chars = text.chars();
                    let single_ascii = match (chars.next(), chars.next()) {
                        (Some(c), None) if c.is_ascii() && !c.is_control() => Some(c),
                        _ => None,
                    };

                    if let Some(ch) = single_ascii {
                        if bypass_formula || !self.config.enabled {
                            if !ch.is_ascii_alphabetic() {
                                self.reset();
                            }
                            out.push(Event::Text(text));
                        } else {
                            let diff = self.feed_char(ch);
                            for _ in 0..diff.backspaces {
                                out.push(synthetic_backspace());
                            }
                            if !diff.insert.is_empty() {
                                out.push(Event::Text(diff.insert));
                            }
                        }
                    } else {
                        self.reset();
                        out.push(Event::Text(text));
                    }
                }

                other => out.push(other),
            }
        }

        raw.events = out;
    }

    fn try_transform(&self, ch: char) -> Option<(Vec<char>, bool)> {
        let lower = ch.to_ascii_lowercase();

        // 1. Tone keys: s, f, r, x, j, z
        if let Some(tone) = tone_from_key(lower) {
            return apply_tone_key(&self.word, ch, tone, self.config.modern_tone);
        }

        // 2. Consonantal `dd -> đ` (and `đ + d -> dd` undo)
        if lower == 'd' {
            return apply_d_key(&self.word, ch);
        }

        // 3. Circumflex vowels: `aa -> â`, `ee -> ê`, `oo -> ô`
        if matches!(lower, 'a' | 'e' | 'o') {
            return apply_circumflex_key(&self.word, ch, lower);
        }

        // 4. Horn / breve key: `w` (`aw -> ă`, `ow -> ơ`, `uw -> ư`, `uow -> ươ`, standalone `w -> ư`)
        if lower == 'w' {
            return apply_w_key(&self.word, ch, self.config.smart_w, self.config.modern_tone);
        }

        None
    }
}

fn synthetic_backspace() -> Event {
    Event::Key {
        key: Key::Backspace,
        physical_key: Some(Key::Backspace),
        pressed: true,
        repeat: false,
        modifiers: Modifiers::NONE,
    }
}

fn compute_diff(old: &[char], new: &[char]) -> KeyDiff {
    let common = old.iter().zip(new.iter()).take_while(|(a, b)| a == b).count();
    KeyDiff {
        backspaces: old.len() - common,
        insert: new[common..].iter().collect(),
    }
}

// ============================================================================
// Vietnamese vowel / tone tables & syllable rules
// ============================================================================

/// Tone index: 0 = ngang, 1 = sắc, 2 = huyền, 3 = hỏi, 4 = ngã, 5 = nặng.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct VowelInfo {
    /// Base vowel kind: 0=a, 1=ă, 2=â, 3=e, 4=ê, 5=i, 6=o, 7=ô, 8=ơ, 9=u, 10=ư, 11=y
    kind: usize,
    tone: usize,
    upper: bool,
}

const VOWEL_TABLE: [[char; 6]; 12] = [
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

const VOWEL_TABLE_UPPER: [[char; 6]; 12] = [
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

const V_A: usize = 0;
const V_AW: usize = 1;
const V_AA: usize = 2;
const V_E: usize = 3;
const V_EE: usize = 4;
const V_I: usize = 5;
const V_O: usize = 6;
const V_OO: usize = 7;
const V_OW: usize = 8;
const V_U: usize = 9;
const V_UW: usize = 10;
const V_Y: usize = 11;

fn parse_vowel(c: char) -> Option<VowelInfo> {
    for (kind, row) in VOWEL_TABLE.iter().enumerate() {
        if let Some(tone) = row.iter().position(|&v| v == c) {
            return Some(VowelInfo { kind, tone, upper: false });
        }
    }
    for (kind, row) in VOWEL_TABLE_UPPER.iter().enumerate() {
        if let Some(tone) = row.iter().position(|&v| v == c) {
            return Some(VowelInfo { kind, tone, upper: true });
        }
    }
    None
}

fn compose_vowel(info: VowelInfo) -> char {
    if info.upper {
        VOWEL_TABLE_UPPER[info.kind][info.tone]
    } else {
        VOWEL_TABLE[info.kind][info.tone]
    }
}

fn is_shaped_vowel(kind: usize) -> bool {
    matches!(kind, V_AW | V_AA | V_EE | V_OO | V_OW | V_UW)
}

fn tone_from_key(lower: char) -> Option<usize> {
    match lower {
        'z' => Some(0),
        's' => Some(1),
        'f' => Some(2),
        'r' => Some(3),
        'x' => Some(4),
        'j' => Some(5),
        _ => None,
    }
}

fn has_any_tone(word: &[char]) -> bool {
    word.iter().any(|&c| parse_vowel(c).is_some_and(|v| v.tone != 0))
}

fn current_tone(word: &[char]) -> usize {
    word.iter()
        .find_map(|&c| parse_vowel(c).filter(|v| v.tone != 0).map(|v| v.tone))
        .unwrap_or(0)
}

fn strip_all_tones(word: &mut [char]) {
    for c in word.iter_mut() {
        if let Some(mut v) = parse_vowel(*c) {
            if v.tone != 0 {
                v.tone = 0;
                *c = compose_vowel(v);
            }
        }
    }
}

/// Finds the indices of the active vowel nucleus in `word`, excluding glide `u` in `qu-`
/// and `i` in `gi-` when followed by another vowel.
fn vowel_nucleus_indices(word: &[char]) -> Vec<usize> {
    let mut indices: Vec<usize> = word
        .iter()
        .enumerate()
        .filter_map(|(i, &c)| parse_vowel(c).map(|_| i))
        .collect();

    if indices.len() >= 2 {
        let first = indices[0];
        if first >= 1 {
            let prev = word[first - 1].to_ascii_lowercase();
            let v0 = parse_vowel(word[first]).map(|v| v.kind);
            if (prev == 'q' && v0 == Some(V_U)) || (prev == 'g' && v0 == Some(V_I)) {
                indices.remove(0);
            }
        }
    }

    indices
}

/// Chooses the target vowel index inside `word` for placing a Vietnamese tone mark.
fn pick_tone_index(word: &[char], modern_tone: bool) -> Option<usize> {
    let nucleus = vowel_nucleus_indices(word);
    if nucleus.is_empty() {
        return None;
    }

    // 1. Prefer shaped vowels (`ê`, `ơ`, `â`, `ô`, `ă`, `ư`).
    // If both `ư` and `ơ` are present (`ươ`), place the tone on `ơ`.
    let shaped: Vec<usize> = nucleus
        .iter()
        .copied()
        .filter(|&i| parse_vowel(word[i]).is_some_and(|v| is_shaped_vowel(v.kind)))
        .collect();
    if shaped.len() >= 2 {
        if let Some(&idx) = shaped
            .iter()
            .find(|&&i| parse_vowel(word[i]).is_some_and(|v| v.kind == V_OW))
        {
            return Some(idx);
        }
        return shaped.last().copied();
    }
    if shaped.len() == 1 {
        return Some(shaped[0]);
    }

    // 2. Single vowel.
    if nucleus.len() == 1 {
        return Some(nucleus[0]);
    }

    // 3. Three vowels (`oai`, `uya`, `ieu`, `uoi`, ...): middle vowel carries the tone.
    if nucleus.len() >= 3 {
        return Some(nucleus[1]);
    }

    // 4. Two unshaped vowels.
    let i0 = nucleus[0];
    let i1 = nucleus[1];
    let has_coda = i1 + 1 < word.len();
    if has_coda {
        return Some(i1);
    }

    let k0 = parse_vowel(word[i0]).map(|v| v.kind);
    let k1 = parse_vowel(word[i1]).map(|v| v.kind);
    let is_oa_oe_uy = matches!(
        (k0, k1),
        (Some(V_O), Some(V_A)) | (Some(V_O), Some(V_E)) | (Some(V_U), Some(V_Y))
    );

    if is_oa_oe_uy && modern_tone {
        Some(i1)
    } else {
        Some(i0)
    }
}

fn reposition_existing_tone(word: &[char], modern_tone: bool) -> Option<Vec<char>> {
    let tone = current_tone(word);
    if tone == 0 {
        return None;
    }
    let target = pick_tone_index(word, modern_tone)?;
    let mut next = word.to_vec();
    strip_all_tones(&mut next);
    if let Some(mut v) = parse_vowel(next[target]) {
        v.tone = tone;
        next[target] = compose_vowel(v);
    }
    (next != word).then_some(next)
}

/// Checks whether `word` has a valid Vietnamese syllable structure (contiguous vowel nucleus
/// after optional `qu-`/`gi-` onset and a valid Vietnamese final coda: empty, c, ch, m, n, ng, nh, p, t).
/// Prevents Telex from mangling English words like `telex`, `select`, `delete`, `border`, `header`.
fn is_valid_vietnamese_rhyme(word: &[char]) -> bool {
    let nucleus = vowel_nucleus_indices(word);
    if nucleus.is_empty() {
        return false;
    }
    // All vowels in the nucleus must be contiguous (no V-C-V split).
    for pair in nucleus.windows(2) {
        if pair[1] != pair[0] + 1 {
            return false;
        }
    }
    let last_vowel = *nucleus.last().unwrap_or(&0);
    let coda: String = word[last_vowel + 1..]
        .iter()
        .map(|c| c.to_ascii_lowercase())
        .collect();
    matches!(coda.as_str(), "" | "c" | "ch" | "m" | "n" | "ng" | "nh" | "p" | "t")
}

fn apply_tone_key(
    word: &[char],
    raw_ch: char,
    tone: usize,
    modern_tone: bool,
) -> Option<(Vec<char>, bool)> {
    if word.is_empty() || !is_valid_vietnamese_rhyme(word) {
        return None;
    }
    let existing = current_tone(word);

    // `z` clears an existing tone; if no tone exists, let literal `z` pass through.
    if tone == 0 {
        if existing == 0 {
            return None;
        }
        let mut next = word.to_vec();
        strip_all_tones(&mut next);
        return Some((next, false));
    }

    // Double-key escape: pressing the same tone key twice removes the tone and appends the key.
    if existing == tone {
        let mut next = word.to_vec();
        strip_all_tones(&mut next);
        next.push(raw_ch);
        return Some((next, true));
    }

    let target = pick_tone_index(word, modern_tone)?;
    let mut next = word.to_vec();
    strip_all_tones(&mut next);
    if let Some(mut v) = parse_vowel(next[target]) {
        v.tone = tone;
        next[target] = compose_vowel(v);
        return Some((next, false));
    }
    None
}

fn apply_d_key(word: &[char], raw_ch: char) -> Option<(Vec<char>, bool)> {
    if word.is_empty() {
        return None;
    }
    // Allow `dd` immediately or after a valid Vietnamese rhyme (e.g. `did -> đi`),
    // but skip multi-syllable English words like `bordered`.
    if word.len() > 1 && word.iter().any(|&c| parse_vowel(c).is_some()) && !is_valid_vietnamese_rhyme(word) {
        return None;
    }
    let first = word[0];
    if first == 'd' || first == 'D' {
        let mut next = word.to_vec();
        next[0] = if first == 'D' { 'Đ' } else { 'đ' };
        return Some((next, false));
    }
    if first == 'đ' || first == 'Đ' {
        let mut next = word.to_vec();
        next[0] = if first == 'Đ' { 'D' } else { 'd' };
        next.push(raw_ch);
        return Some((next, true));
    }
    None
}

fn apply_circumflex_key(word: &[char], raw_ch: char, lower: char) -> Option<(Vec<char>, bool)> {
    if !is_valid_vietnamese_rhyme(word) {
        return None;
    }
    let (plain_kind, circumflex_kind) = match lower {
        'a' => (V_A, V_AA),
        'e' => (V_E, V_EE),
        'o' => (V_O, V_OO),
        _ => return None,
    };

    // Undo if already circumflex (`â + a -> aa`, `ê + e -> ee`, `ô + o -> oo`).
    if let Some(idx) = word
        .iter()
        .rposition(|&c| parse_vowel(c).is_some_and(|v| v.kind == circumflex_kind))
    {
        let mut next = word.to_vec();
        if let Some(mut v) = parse_vowel(next[idx]) {
            v.kind = plain_kind;
            next[idx] = compose_vowel(v);
            next.push(raw_ch);
            return Some((next, true));
        }
    }

    // Upgrade matching plain vowel (`a -> â`, `e -> ê`, `o -> ô`).
    if let Some(idx) = word
        .iter()
        .rposition(|&c| parse_vowel(c).is_some_and(|v| v.kind == plain_kind))
    {
        let mut next = word.to_vec();
        if let Some(mut v) = parse_vowel(next[idx]) {
            v.kind = circumflex_kind;
            next[idx] = compose_vowel(v);
            return Some((next, false));
        }
    }

    None
}

fn apply_w_key(
    word: &[char],
    raw_ch: char,
    smart_w: bool,
    modern_tone: bool,
) -> Option<(Vec<char>, bool)> {
    let has_vowel = word.iter().any(|&c| parse_vowel(c).is_some());
    if has_vowel && !is_valid_vietnamese_rhyme(word) {
        return None;
    }

    // 1. Check `ươ + w -> uow` undo.
    for i in 0..word.len().saturating_sub(1) {
        let v0 = parse_vowel(word[i]);
        let v1 = parse_vowel(word[i + 1]);
        if let (Some(mut a), Some(mut b)) = (v0, v1) {
            if a.kind == V_UW && b.kind == V_OW {
                let mut next = word.to_vec();
                a.kind = V_U;
                b.kind = V_O;
                next[i] = compose_vowel(a);
                next[i + 1] = compose_vowel(b);
                next.push(raw_ch);
                return Some((next, true));
            }
        }
    }

    // 2. Check compound `uo + w -> ươ` (also handles `ưo + w -> ươ` and `uơ + w -> ươ`).
    for i in 0..word.len().saturating_sub(1) {
        let v0 = parse_vowel(word[i]);
        let v1 = parse_vowel(word[i + 1]);
        if let (Some(mut a), Some(mut b)) = (v0, v1) {
            let is_uo = matches!((a.kind, b.kind), (V_U, V_O) | (V_UW, V_O) | (V_U, V_OW));
            if is_uo {
                // Do not turn `quo` into `qươ` (`qu-` is an onset).
                let preceded_by_q = i >= 1 && word[i - 1].to_ascii_lowercase() == 'q';
                if !preceded_by_q {
                    let mut next = word.to_vec();
                    let tone = a.tone.max(b.tone);
                    a.kind = V_UW;
                    a.tone = 0;
                    b.kind = V_OW;
                    b.tone = tone;
                    next[i] = compose_vowel(a);
                    next[i + 1] = compose_vowel(b);
                    if let Some(repositioned) = reposition_existing_tone(&next, modern_tone) {
                        next = repositioned;
                    }
                    return Some((next, false));
                }
            }
        }
    }

    // 3. Undo single horn/breve (`ă + w -> aw`, `ơ + w -> ow`, `ư + w -> uw` or standalone `ư + w -> w`).
    if let Some(idx) = word.iter().rposition(|&c| {
        parse_vowel(c).is_some_and(|v| matches!(v.kind, V_AW | V_OW | V_UW))
    }) {
        let mut next = word.to_vec();
        if let Some(mut v) = parse_vowel(next[idx]) {
            if v.kind == V_UW && word.len() == 1 && smart_w {
                // Standalone `w -> ư`, second `w -> w`.
                return Some((vec![raw_ch], true));
            }
            v.kind = match v.kind {
                V_AW => V_A,
                V_OW => V_O,
                V_UW => V_U,
                other => other,
            };
            next[idx] = compose_vowel(v);
            next.push(raw_ch);
            return Some((next, true));
        }
    }

    // 4. Single horn/breve upgrade (`a -> ă`, `o -> ơ`, `u -> ư`).
    if let Some(idx) = word.iter().rposition(|&c| {
        parse_vowel(c).is_some_and(|v| matches!(v.kind, V_A | V_O | V_U))
    }) {
        // Avoid turning `u` in `qu` into `qư` when `w` is typed right after `qu`.
        if idx >= 1
            && word[idx - 1].to_ascii_lowercase() == 'q'
            && parse_vowel(word[idx]).is_some_and(|v| v.kind == V_U)
        {
            return None;
        }
        let mut next = word.to_vec();
        if let Some(mut v) = parse_vowel(next[idx]) {
            v.kind = match v.kind {
                V_A => V_AW,
                V_O => V_OW,
                V_U => V_UW,
                other => other,
            };
            next[idx] = compose_vowel(v);
            if let Some(repositioned) = reposition_existing_tone(&next, modern_tone) {
                next = repositioned;
            }
            return Some((next, false));
        }
    }

    // 5. Standalone `w -> ư` when smart_w is enabled and no vowel exists yet.
    if smart_w && !has_vowel {
        let mut next = word.to_vec();
        next.push(if raw_ch.is_uppercase() { 'Ư' } else { 'ư' });
        return Some((next, false));
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn type_text(engine: &mut TelexEngine, input: &str) -> String {
        let mut buf: Vec<char> = Vec::new();
        for ch in input.chars() {
            let text_so_far: String = buf.iter().collect();
            let bypass = engine.config.formula_auto_bypass
                && TelexEngine::should_bypass_formula(&text_so_far, buf.len());
            if bypass {
                engine.reset();
                buf.push(ch);
                continue;
            }
            let diff = engine.feed_char(ch);
            for _ in 0..diff.backspaces {
                buf.pop();
            }
            buf.extend(diff.insert.chars());
        }
        buf.into_iter().collect()
    }

    #[test]
    fn basic_vietnamese_words_and_tones() {
        let mut e = TelexEngine::default();
        assert_eq!(type_text(&mut e, "Vieetj Nam"), "Việt Nam");
        e.reset();
        assert_eq!(type_text(&mut e, "tieengs Vieetj"), "tiếng Việt");
        e.reset();
        assert_eq!(type_text(&mut e, "nguowif duowngf"), "người dường");
        e.reset();
        assert_eq!(type_text(&mut e, "truowngf hocj"), "trường học");
        e.reset();
        assert_eq!(type_text(&mut e, "ddoof thij"), "đồ thị");
        e.reset();
        assert_eq!(type_text(&mut e, "quyeenf giayf quar"), "quyền giày quả");
    }

    #[test]
    fn modern_vs_classic_tone_rules() {
        // Modern (kiểu mới: dấu trên nguyên âm thứ 2): hoà, khoẻ, thuỷ
        let mut modern = TelexEngine::new(TelexConfig {
            modern_tone: true,
            ..Default::default()
        });
        assert_eq!(type_text(&mut modern, "hoaf khoer thuyr"), "hoà khoẻ thuỷ");

        // Classic (kiểu cũ: dấu trên nguyên âm thứ 1): hòa, khỏe, thủy
        let mut classic = TelexEngine::new(TelexConfig {
            modern_tone: false,
            ..Default::default()
        });
        assert_eq!(type_text(&mut classic, "hoaf khoer thuyr"), "hòa khỏe thủy");
    }

    #[test]
    fn double_key_escape_and_english_coda_protection() {
        let mut e = TelexEngine::default();
        assert_eq!(type_text(&mut e, "ass off ddd eee"), "as of dd ee");
        e.reset();
        assert_eq!(type_text(&mut e, "telex select delete"), "telex select delete");
    }

    #[test]
    fn formula_auto_bypass_protects_excel_functions_and_allows_vietnamese_strings() {
        let mut e = TelexEngine::default();
        assert_eq!(
            type_text(&mut e, r#"=IF(A1>=5, "DDajt", "Khoong ddajt")"#),
            r#"=IF(A1>=5, "Đạt", "Không đạt")"#
        );
        e.reset();
        assert_eq!(type_text(&mut e, "=OFFSET(A1,1,0)+AVERAGE(B1:B5)"), "=OFFSET(A1,1,0)+AVERAGE(B1:B5)");
        e.reset();
        assert_eq!(
            type_text(&mut e, r#"=VLOOKUP("Nguyeenx", A1:C9, 2, FALSE)"#),
            r#"=VLOOKUP("Nguyễn", A1:C9, 2, FALSE)"#
        );
    }

    #[test]
    fn tone_clear_with_z() {
        let mut e = TelexEngine::default();
        assert_eq!(type_text(&mut e, "hoasz"), "hoa");
    }
}
