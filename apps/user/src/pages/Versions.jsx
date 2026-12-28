import { useState } from 'react';
import { money } from '../api';

const keyOf = (l) => [l.costCode, l.costCenter, l.projectCode || '-', l.expenseType].join(' / ');
const totals = (lines) => lines.reduce((m, l) => m.set(keyOf(l), (m.get(keyOf(l)) || 0) + l.amount), new Map());

// So bản đã bị trả lại với số liệu hiện tại.
export default function Versions({ versions, lines }) {
  const [picked, setPicked] = useState(versions[0].version);
  const old = versions.find((v) => v.version === picked) || versions[0];
  const before = totals(old.lines);
  const now = totals(lines);
  const keys = [...new Set([...before.keys(), ...now.keys()])].sort();
  const diff = lines.reduce((s, l) => s + l.amount, 0) - old.total;

  return (
    <div className="card">
      <h3>So sánh phiên bản</h3>
      <div className="row">
        <select aria-label="Phiên bản" value={old.version} onChange={(e) => setPicked(Number(e.target.value))}>
          {versions.map((v) => <option key={v.version} value={v.version}>v{v.version} - {new Date(v.createdAt).toLocaleString('vi-VN')}</option>)}
        </select>
      </div>
      <p className="muted">{old.createdBy} trả lại: {old.reason}</p>
      <table>
        <thead><tr><th>Mã chi phí / Cost Center / Dự án / Loại</th><th className="num">v{old.version}</th><th className="num">Hiện tại</th><th className="num">Chênh lệch</th></tr></thead>
        <tbody>
          {keys.map((k) => {
            const d = (now.get(k) || 0) - (before.get(k) || 0);
            return (
              <tr key={k}>
                <td>{k}</td><td className="num">{money(before.get(k) || 0)}</td><td className="num">{money(now.get(k) || 0)}</td>
                <td className={`num ${d < 0 ? 'neg' : ''}`}>{d > 0 ? '+' : ''}{money(d)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr><td><strong>Tổng</strong></td><td className="num">{money(old.total)}</td><td className="num">{money(old.total + diff)}</td><td className="num"><strong>{diff > 0 ? '+' : ''}{money(diff)}</strong></td></tr></tfoot>
      </table>
    </div>
  );
}
