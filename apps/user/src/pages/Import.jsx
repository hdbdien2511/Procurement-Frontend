import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { Icon } from '../icons';
import { Alerts, PageHead, Req, downloadCsv } from '../ui';

const HEADER = ['Năm', 'Phòng ban', 'Mã chi phí', 'Cost Center', 'Dự án', 'Số tiền', 'Loại tiền', 'BAU/NEW'];
const FIELDS = ['year', 'division', 'costCode', 'costCenter', 'projectCode', 'amount', 'currency', 'expenseType'];

// Cột của file mẫu: [bắt buộc, giải thích, ví dụ].
const GUIDE = [
  [true, 'Năm ngân sách, 4 chữ số', '2027'],
  [true, 'Mã Phòng ban trong Danh mục', 'ITD'],
  [true, 'Mã chi phí (L8), phải thuộc Phòng ban', 'mã trong Danh mục'],
  [true, 'Mã Cost Center', 'mã trong Danh mục'],
  [false, 'Mã dự án (L10); để trống hoặc BAU nếu không theo dự án', 'BAU'],
  [true, 'Số tiền theo loại tiền, không ghi đơn vị', '500000000'],
  [false, 'Mã loại tiền; để trống là VND', 'VND'],
  [false, 'BAU hoặc NEW; để trống lấy theo mã chi phí', 'BAU'],
];

// Mỗi Phòng ban và mã chi phí của nó là một dòng điền sẵn, chỉ cần nhập số tiền.
function templateRows(catalog) {
  const year = String(new Date().getFullYear() + 1);
  const rows = (catalog?.divisions || []).filter((d) => d.active).flatMap((d) => (d.costCodes || [])
    .map((code) => [year, d.code, code, '', '', '', 'VND', '']));
  return rows.length ? rows : [[year, 'ITD', '', '', 'BAU', '', 'VND', 'BAU']];
}

// Số nguyên hoặc có phân nhóm nghìn; với ngoại tệ cho phép 2 số lẻ sau dấu chấm.
function parseAmount(text) {
  if (/^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(text)) return Number(text.replace(/[.,\s]/g, ''));
  return /^\d+\.\d{1,2}$/.test(text) ? Number(text) : null;
}

function parseRows(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.replace(/[;,\t\s]/g, ''));
  if (lines.length < 2) throw new Error('Cần dòng tiêu đề và ít nhất một dòng dữ liệu.');
  const sep = ['\t', ';', ','].find((s) => lines[0].includes(s));
  const cells = (line) => line.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim());
  const width = sep ? cells(lines[0]).length : 0;
  if (width < 6 || width > 8) throw new Error(`Dòng tiêu đề phải có 6 đến 8 cột: ${HEADER.join(', ')}.`);
  // Dòng điền sẵn trong file mẫu chưa nhập số tiền thì bỏ qua và báo số lượng.
  const all = lines.slice(1).map((line) => {
    const c = cells(line);
    return Object.fromEntries(FIELDS.map((f, i) => [f, c[i] || (f === 'currency' ? 'VND' : '')]));
  });
  const filled = all.filter((r) => r.amount);
  if (!filled.length) throw new Error('Chưa dòng nào có Số tiền.');
  return { rows: filled, skipped: all.length - filled.length };
}

// Chuẩn hóa dòng đang sửa thành dữ liệu gửi API, kèm lỗi định dạng.
function normalize(row, i) {
  const errors = [];
  const amount = parseAmount(String(row.amount).trim());
  const upper = (v) => String(v).trim().toUpperCase();
  if (!/^20\d\d$/.test(String(row.year).trim())) errors.push({ row: i + 1, message: `Năm không hợp lệ: ${row.year || '(trống)'}` });
  if (!row.division || !row.costCode || !row.costCenter) errors.push({ row: i + 1, message: 'Thiếu Phòng ban, Mã chi phí hoặc Cost Center' });
  if (!amount) errors.push({ row: i + 1, message: `Số tiền không hợp lệ: ${row.amount || '(trống)'}` });
  const project = upper(row.projectCode);
  const expenseType = upper(row.expenseType);
  if (expenseType && !['BAU', 'NEW'].includes(expenseType)) errors.push({ row: i + 1, message: `BAU/NEW không hợp lệ: ${row.expenseType}` });
  return {
    errors,
    data: {
      year: Number(row.year),
      division: upper(row.division),
      costCode: upper(row.costCode),
      costCenter: upper(row.costCenter),
      projectCode: !project || project === 'BAU' ? null : project,
      amount,
      currency: upper(row.currency) || 'VND',
      expenseType: expenseType || null,
    },
  };
}

export default function Import() {
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [checked, setChecked] = useState(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState(0);
  const [catalog, setCatalog] = useState(null);
  useEffect(() => { api('/catalog').then(setCatalog).catch(() => setCatalog(null)); }, []);

  const edit = (next) => {
    setRows(next);
    setResult(null);
    setChecked(null);
    setError('');
  };

  const load = (value) => {
    setText(value);
    setError('');
    setSkipped(0);
    try {
      const parsed = parseRows(value);
      edit(parsed.rows);
      setSkipped(parsed.skipped);
    } catch (e) {
      edit([]);
      setError(e.message);
    }
  };

  const send = async (data, dryRun) => {
    setBusy(true);
    setError('');
    try {
      const r = await api('/budget-plans/import', { method: 'POST', body: { rows: data, dryRun } });
      setResult(r);
      setChecked(r.errors.length ? null : data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const check = () => {
    const parsed = rows.map(normalize);
    const errors = parsed.flatMap((p) => p.errors);
    if (errors.length) {
      setResult({ errors, plans: [], created: false });
      return;
    }
    void send(parsed.map((p) => p.data), true);
  };

  const readFile = (file) => { if (file) void file.text().then(load); };
  const bad = new Set((result?.errors || []).map((e) => e.row));

  return (
    <>
      <PageHead title="Nạp ngân sách" note="Nạp file CSV hoặc dán từ Excel, sửa trực tiếp, kiểm tra rồi xác nhận.">
        <button className="outline" onClick={() => downloadCsv('mau-nap-ngan-sach', HEADER, templateRows(catalog))}>
          <Icon name="download" size={16} /> Tải file mẫu
        </button>
      </PageHead>

      <div className="grid-2">
        <label
          className={`card dropzone ${over ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files[0]); }}
        >
          <Icon name="upload" size={32} />
          <b>Kéo thả file CSV UTF-8 vào đây, hoặc bấm để chọn</b>
          <small>Cột: {HEADER.join(' | ')}</small>
          <input type="file" accept=".csv,.txt" hidden onChange={(e) => { readFile(e.target.files[0]); e.target.value = ''; }} />
        </label>
        <div className="card">
          <label>Hoặc dán vùng dữ liệu copy từ Excel (kèm dòng tiêu đề)
            <textarea rows={5} value={text} onChange={(e) => load(e.target.value)} />
          </label>
        </div>
      </div>

      <details className="card">
        <summary>Cách điền file mẫu</summary>
        <table>
          <thead><tr><th>Cột</th><th>Nội dung</th><th>Ví dụ</th></tr></thead>
          <tbody>
            {HEADER.map((h, i) => <tr key={h}><td>{h}{GUIDE[i][0] && <Req />}</td><td>{GUIDE[i][1]}</td><td>{GUIDE[i][2]}</td></tr>)}
          </tbody>
        </table>
      </details>

      {skipped > 0 && <div className="alert warn">Đã bỏ qua {skipped} dòng chưa nhập Số tiền.</div>}
      <Alerts error={error} msg={result?.created ? 'Đã tạo phiếu nháp. Mở phiếu để gửi duyệt.' : ''} />

      {rows.length > 0 && !result?.created && (
        <div className="card">
          <h3>Dữ liệu chờ nạp ({rows.length} dòng)</h3>
          <div className="table-scroll tall">
            <table className="edit">
              <thead><tr><th>#</th>{HEADER.map((h) => <th key={h}>{h}</th>)}<th /></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={bad.has(i + 1) ? 'bad' : ''}>
                    <td>{i + 1}</td>
                    {FIELDS.map((f, n) => (
                      <td key={f}><input aria-label={`${HEADER[n]} dòng ${i + 1}`} value={r[f]} onChange={(e) => edit(rows.map((x, k) => (k === i ? { ...x, [f]: e.target.value } : x)))} /></td>
                    ))}
                    <td><button type="button" className="danger" onClick={() => edit(rows.filter((_, k) => k !== i))} aria-label={`Xóa dòng ${i + 1}`}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button type="button" className="outline" onClick={() => edit([...rows, { ...rows[rows.length - 1], amount: '' }])}>+ Thêm dòng</button>
            <button type="button" disabled={busy} onClick={check}>Kiểm tra</button>
            <button type="button" disabled={busy || !checked} onClick={() => void send(checked, false)}>Xác nhận nạp</button>
          </div>
        </div>
      )}

      {result?.errors.length > 0 && (
        <div className="card">
          <h3>Lỗi cần sửa</h3>
          <table>
            <thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead>
            <tbody>{result.errors.map((e, i) => <tr key={i}><td>{e.row ?? '-'}</td><td className="neg">{e.message}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {result && !result.errors.length && (
        <div className="card">
          <h3>{result.created ? 'Phiếu đã tạo' : 'Dữ liệu hợp lệ, sẽ tạo'}</h3>
          <table>
            <thead><tr><th>Năm</th><th>Phòng ban</th><th className="num">Số dòng</th><th className="num">Tổng quy đổi (VND)</th><th /></tr></thead>
            <tbody>
              {result.plans.map((p) => (
                <tr key={`${p.year}-${p.division}`}>
                  <td>{p.year}</td><td>{p.division}</td><td className="num">{p.lineCount}</td><td className="num">{money(p.total)}</td>
                  <td>{p.id && <Link to={`/plans/${p.id}`}>Phiếu #{p.id}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
