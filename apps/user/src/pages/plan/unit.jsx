// Đơn vị hiển thị tiền: VND, triệu, tỷ. Chỉ đổi cách hiện, số lưu và ô nhập vẫn là VND.
import { useSyncExternalStore } from 'react';
import { money } from '../../api';

const UNITS = [['1', 'VND', 0], ['1000000', 'Triệu VND', 1], ['1000000000', 'Tỷ VND', 3]];
const KEY = 'money-unit';
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
const read = () => localStorage.getItem(KEY) || '1';

export function useUnit() {
  const value = useSyncExternalStore(subscribe, read);
  const [size, name, digits] = UNITS.find((u) => u[0] === value) || UNITS[0];
  const show = (n) => (size === '1' ? money(n) : (Number(n || 0) / Number(size)).toLocaleString('vi-VN', { maximumFractionDigits: digits }));
  return { show, name, size: Number(size) };
}

export function UnitSwitch() {
  const value = useSyncExternalStore(subscribe, read);
  const pick = (next) => { localStorage.setItem(KEY, next); listeners.forEach((f) => f()); };
  return (
    <div className="tabs" role="group" aria-label="Đơn vị tiền">
      {UNITS.map(([size, name]) => <button key={size} type="button" className={size === value ? 'on' : ''} aria-pressed={size === value} onClick={() => pick(size)}>{name}</button>)}
    </div>
  );
}
