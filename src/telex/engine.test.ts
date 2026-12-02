import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateTyping, shouldBypassFormula } from './engine';
import { computeTabletMetrics, recommendedTabletScale } from './tabletScale';

test('composes core Vietnamese Telex vowels, consonants, and tones', () => {
  assert.equal(simulateTyping('Vieetj Nam').text, 'Việt Nam');
  assert.equal(simulateTyping('tieengs Vieetj').text, 'tiếng Việt');
  assert.equal(simulateTyping('nguowif duowngf').text, 'người dường');
  assert.equal(simulateTyping('truowngf hocj').text, 'trường học');
  assert.equal(simulateTyping('ddoof thij').text, 'đồ thị');
  assert.equal(simulateTyping('quyeenf giayf quar').text, 'quyền giày quả');
});

test('supports modern vs classic tone placement rules', () => {
  // Modern (kiểu mới: dấu trên nguyên âm thứ 2): hoà, khoẻ, thuỷ
  assert.equal(
    simulateTyping('hoaf khoer thuyr', { modernTone: true }).text,
    'hoà khoẻ thuỷ'
  );
  // Classic (kiểu cũ: dấu trên nguyên âm thứ 1): hòa, khỏe, thủy
  assert.equal(
    simulateTyping('hoaf khoer thuyr', { modernTone: false }).text,
    'hòa khỏe thủy'
  );
});

test('double-key escape and Vietnamese coda guard protect English words', () => {
  assert.equal(simulateTyping('ass off ddd eee').text, 'as of dd ee');
  assert.equal(simulateTyping('telex select delete').text, 'telex select delete');
});

test('z key strips tone mark on active syllable', () => {
  assert.equal(simulateTyping('hoasz').text, 'hoa');
});

test('formula auto-bypass protects Excel functions and activates inside quoted Vietnamese strings', () => {
  assert.equal(shouldBypassFormula('=IF(A1>0, ', 10), true);
  assert.equal(shouldBypassFormula('=IF(A1>0, "DD', 13), false);
  assert.equal(
    simulateTyping('=IF(A1>=5, "DDajt", "Khoong ddajt")').text,
    '=IF(A1>=5, "Đạt", "Không đạt")'
  );
  assert.equal(
    simulateTyping('=OFFSET(A1,1,0)+AVERAGE(B1:B5)').text,
    '=OFFSET(A1,1,0)+AVERAGE(B1:B5)'
  );
  assert.equal(
    simulateTyping('=VLOOKUP("Nguyeenx", A1:C9, 2, FALSE)').text,
    '=VLOOKUP("Nguyễn", A1:C9, 2, FALSE)'
  );
});

test('computes minimal backspace diff when transforming tail characters', () => {
  const { steps } = simulateTyping('tieengs');
  const lastStep = steps[steps.length - 1];
  // `tieeng` -> `tiếng`: common prefix is `ti` (2 chars), replaces `êng` (3 chars) with `ếng`
  assert.equal(lastStep.backspaces, 3);
  assert.equal(lastStep.insert, 'ếng');
});

test('tablet DPI scale picks balanced interface_scale across Android tablet sizes', () => {
  assert.equal(recommendedTabletScale(893, 533), 95);
  assert.equal(recommendedTabletScale(1138, 711), 100);
  assert.equal(recommendedTabletScale(1280, 800), 110);
  assert.equal(recommendedTabletScale(1480, 924), 115);
  assert.equal(recommendedTabletScale(600, 960), 80);

  const metrics = computeTabletMetrics(2560, 1600, 2.0, 'landscape');
  assert.equal(metrics.logicalWidthDp, 1280);
  assert.equal(metrics.recommendedScalePercent, 110);
  assert.ok(metrics.visibleColumns >= 12);
  assert.ok(metrics.visibleRows >= 20);
});
