import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, showAmount } from '../src/amount.js';

test('nhận số kiểu vi và en', () => {
  for (const [text, want] of [
    ['1250.75', '1250.75'], ['1,250.75', '1250.75'], ['1250,75', '1250.75'], ['1.250,75', '1250.75'],
    ['1,234,567.8', '1234567.8'], ['1.234.567,8', '1234567.8'], ['1.250', '1250'], ['1,250', '1250'],
    [' 1 250,75 ', '1250.75'], ['1250.', '1250'], ['.5', '0.5'], ['007', '7'], ['', ''],
  ]) assert.equal(parseAmount(text, 2), want, text);
});

test('không đoán khi chữ không rõ', () => {
  for (const text of ['0.125', '1250.750 5', '1.25.5', '12,50,000', '1.250.0', '1,25.000,1', 'abc', '$5', '.', '-5', '1234567890123456']) {
    assert.equal(parseAmount(text, 2), null, text);
  }
});

test('VND không nhận phần lẻ khác 0', () => {
  assert.equal(parseAmount('1.250.000', 0), '1250000');
  assert.equal(parseAmount('1,250,000.00', 0), '1250000');
  assert.equal(parseAmount('1250.75', 0), null);
  assert.equal(parseAmount('12,5', 0), null);
});

test('số đã lưu có phần lẻ đọc lại không đổi', () => {
  for (const saved of ['1250.75', '0.05', '1000000.5', '999', '12345678.9']) {
    assert.equal(parseAmount(showAmount(saved), 2), saved);
    assert.equal(parseAmount(saved.replace('.', ','), 2), saved);
  }
});

test('số 0 đứng trước và số 0 thừa phần lẻ được chuẩn hóa', () => {
  assert.equal(parseAmount('01.500.000', 0), '1500000');
  assert.equal(parseAmount('1250,50', 2), '1250.5');
  assert.equal(parseAmount('0,0', 2), '0');
  assert.equal(parseAmount('0,05', 2), '0.05');
});

test('chữ lạ khi dán bị từ chối', () => {
  for (const text of ['$100', '-5', '100 USD', '1e5']) assert.equal(parseAmount(text, 2), null, text);
});
