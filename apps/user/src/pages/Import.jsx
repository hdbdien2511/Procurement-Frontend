import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';

const HEADER = ['Năm', 'Khối', 'Mã chi phí', 'Cost Center', 'Dự án', 'Số tiền'];

// Chỉ nhận số nguyên VND, có thể kèm dấu phân nhóm nghìn. Số lẻ bị từ chối để không đọc sai giá trị.
function parseAmount(text) {
  if (!/^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(text)) return null;
  return Number(text.replace(/[.,\s]/g, ''));
}

function parseRows(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.replace(/[;,\t\s]/g, ''));
  if (lines.length < 2) throw new Error('Cần dòng tiêu đề và ít nhất một dòng dữ liệu.');
  const sep = ['\t', ';', ','].find((s) => lines[0].includes(s));
  const cells = (line) => line.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim());
  if (!sep || cells(lines[0]).length !== HEADER.length) throw new Error(`Dòng tiêu đề phải có 6 cột: ${HEADER.join(', ')}.`);

  const errors = [];
  const rows = lines.slice(1).map((line, i) => {
    const [year, division, costCode, costCenter, projectCode, amountText, ...rest] = cells(line);
    const amount = parseAmount(amountText || '');
    if (rest.length) errors.push({ row: i + 1, message: 'Thừa cột (kiểm tra dấu phân cách trong số tiền)' });
    if (!/^20\d\d$/.test(year)) errors.push({ row: i + 1, message: `Năm không hợp lệ: ${year}` });
    if (!division || !costCode || !costCenter) errors.push({ row: i + 1, message: 'Thiếu Khối, Mã chi phí hoặc Cost Center' });
    if (!amount) errors.push({ row: i + 1, message: `Số tiền không hợp lệ: ${amountText || '(trống)'}` });
    return {
      year: Number(year),
      division: division.toUpperCase(),
      costCode: (costCode || '').toUpperCase(),
      costCenter: (costCenter || '').toUpperCase(),
      projectCode: !projectCode || projectCode.toUpperCase() === 'BAU' ? null : projectCode.toUpperCase(),
      amount,
    };
  });
  return { rows, errors };
}

export default function Import() {
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = (value) => {
    setText(value);
    setResult(null);
    setError('');
  };

  const send = async (data, dryRun) => {
    setBusy(true);
    setError('');
    try {
      setResult(await api('/budget-plans/import', { method: 'POST', body: { rows: data, dryRun } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const check = () => {
    setResult(null);
    setError('');
    try {
      const parsed = parseRows(text);
      if (parsed.errors.length) {
        setResult({ errors: parsed.errors, plans: [], created: false });
        return;
      }
      setRows(parsed.rows);
      void send(parsed.rows, true);
    } catch (e) {
      setError(e.message);
    }
  };

  const readFile = (e) => {
    const file = e.target.files[0];
    if (file) file.text().then(reset);
    e.target.value = '';
  };

  const template = () => {
    const csv = '﻿' + [HEADER, ['2027', 'IT', 'CP-IT-SW', 'CC-010', 'BAU', '500000000']].map((r) => r.join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'mau-nap-ngan-sach.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <h2>Nạp ngân sách từ Excel</h2>
      <div className="card">
        <p className="muted">
          Dán thẳng vùng dữ liệu copy từ Excel (kèm dòng tiêu đề), hoặc chọn file lưu dạng CSV UTF-8.
          Cột: {HEADER.join(' | ')}. Dự án để trống hoặc ghi BAU.
        </p>
        <div className="row">
          <button className="secondary" onClick={template}>Tải file mẫu</button>
          <label>Chọn file CSV<input type="file" accept=".csv,.txt" onChange={readFile} /></label>
        </div>
        <div className="row">
          <textarea style={{ flex: 1 }} rows={8} value={text} onChange={(e) => reset(e.target.value)} />
        </div>
        <button disabled={busy || !text.trim()} onClick={check}>Kiểm tra</button>
      </div>
      {error && <div className="error">{error}</div>}

      {result?.errors.length > 0 && (
        <table>
          <thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead>
          <tbody>
            {result.errors.map((e, i) => <tr key={i}><td>{e.row ?? '-'}</td><td className="error">{e.message}</td></tr>)}
          </tbody>
        </table>
      )}

      {result && result.errors.length === 0 && (
        <div className="card">
          <div className="ok">
            {result.created ? 'Đã tạo phiếu nháp. Mở phiếu để gửi duyệt.' : 'Dữ liệu hợp lệ. Xác nhận để tạo phiếu nháp.'}
          </div>
          <table>
            <thead><tr><th>Năm</th><th>Khối</th><th className="num">Số dòng</th><th className="num">Tổng (VND)</th><th /></tr></thead>
            <tbody>
              {result.plans.map((p) => (
                <tr key={`${p.year}-${p.division}`}>
                  <td>{p.year}</td><td>{p.division}</td><td className="num">{p.lineCount}</td><td className="num">{money(p.total)}</td>
                  <td>{p.id && <Link to={`/plans/${p.id}`}>Phiếu #{p.id}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!result.created && <button disabled={busy} onClick={() => void send(rows, false)}>Xác nhận nạp</button>}
        </div>
      )}
    </>
  );
}
