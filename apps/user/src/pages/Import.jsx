import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { COLUMNS, MONTHS, buildLines, lineTotal, parseAmount, parseText } from '../budgetTemplate';
import { Icon } from '../icons';
import { Alerts, PageHead, Req, downloadCsv } from '../ui';
import { readXlsx } from '../xlsx';

const TEXT_FIELDS = [
  ['year', 'Năm'], ['division', 'Phòng ban'], ['expenseType', 'BAU/NEW'], ['budgetLevel', 'Nhóm ngân sách'],
  ['costCode', 'L8_Code'], ['costName', 'L8_name'], ['costCenter', 'Cost Center'],
];
const TEMPLATE = COLUMNS.filter((c) => !c.optional);

// File mẫu điền sẵn 12 tháng cho một mã, người dùng thay bằng số liệu thật.
export function templateRows(year = new Date().getFullYear() + 1, division = 'ITD') {
  return MONTHS.map((_, i) => [division, '01. Phần mềm', 'SW_1.1', 'Tên mã chi phí', `01/${String(i + 1).padStart(2, '0')}/${year}`, '', 'CC001']);
}
export const downloadTemplate = (year, division) => downloadCsv('mau-nap-ngan-sach', TEMPLATE.map((c) => c.header), templateRows(year, division));

// Chuẩn hóa dòng đang sửa thành dữ liệu gửi API, kèm lỗi định dạng.
function normalize(line, i) {
  const errors = [];
  const upper = (v) => String(v ?? '').trim().toUpperCase();
  const months = line.months.map((m) => parseAmount(m));
  const expenseType = upper(line.expenseType);
  if (!/^20\d\d$/.test(String(line.year).trim())) errors.push({ row: i + 1, message: `Năm không hợp lệ: ${line.year || '(trống)'}` });
  if (!line.division || !line.costCode || !line.costCenter) errors.push({ row: i + 1, message: 'Thiếu Phòng ban, L8_Code hoặc Cost Center' });
  if (!['BAU', 'NEW'].includes(expenseType)) errors.push({ row: i + 1, message: `BAU/NEW không hợp lệ: ${line.expenseType}` });
  if (months.includes(null)) errors.push({ row: i + 1, message: 'Số tiền tháng không hợp lệ' });
  else if (!lineTotal(months)) errors.push({ row: i + 1, message: 'Tổng 12 tháng bằng 0' });
  return {
    errors,
    data: {
      year: Number(line.year),
      division: upper(line.division),
      expenseType,
      budgetLevel: line.budgetLevel.trim() || null,
      costCode: upper(line.costCode),
      costName: line.costName.trim() || null,
      costCenter: upper(line.costCenter),
      projectCode: line.projectCode || null,
      currency: line.currency,
      months: months.map((m) => m ?? 0),
      amount: lineTotal(months),
      attributes: line.attributes,
    },
  };
}

export default function Import() {
  const [text, setText] = useState('');
  const [source, setSource] = useState(null);
  const [lines, setLines] = useState([]);
  const [result, setResult] = useState(null);
  const [checked, setChecked] = useState(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const edit = (next) => {
    setLines(next);
    setResult(null);
    setChecked(null);
    setError('');
  };
  const patch = (i, change) => edit(lines.map((l, k) => (k === i ? { ...l, ...change } : l)));

  const load = (rows, name) => {
    try {
      const parsed = buildLines(rows);
      edit(parsed.lines);
      setSource({ ...parsed, name });
    } catch (e) {
      edit([]);
      setSource(null);
      setError(e.message);
    }
  };

  const paste = (value) => {
    setText(value);
    if (value.trim()) load(parseText(value), 'Dữ liệu dán');
  };

  const readFile = async (file) => {
    if (!file) return;
    setText('');
    setBusy(true);
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      load(rows, file.name);
    } catch (e) {
      edit([]);
      setSource(null);
      setError(e.message);
    } finally {
      setBusy(false);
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
    const parsed = lines.map(normalize);
    const errors = parsed.flatMap((p) => p.errors);
    if (errors.length) {
      setResult({ errors, plans: [], created: false });
      return;
    }
    void send(parsed.map((p) => p.data), true);
  };

  // Lỗi trong file (theo số dòng Excel) phải sửa ở file rồi nạp lại, tránh nạp thiếu số liệu.
  const fileErrors = source?.errors || [];
  const bad = new Set((result?.errors || []).map((e) => e.row));
  const total = lines.reduce((s, l) => s + lineTotal(l.months), 0);
  const newCodes = result?.newCodes;

  return (
    <>
      <PageHead title="Nạp ngân sách" note="Nạp file Excel theo mẫu, mỗi dòng là một tháng. Hệ thống gộp thành một dòng ngân sách cả năm.">
        <button className="outline" onClick={() => downloadTemplate()}>
          <Icon name="download" size={16} /> Tải file mẫu
        </button>
      </PageHead>

      <div className="grid-2">
        <label
          className={`card dropzone ${over ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); void readFile(e.dataTransfer.files[0]); }}
        >
          <Icon name="upload" size={32} />
          <b>Kéo thả file Excel (.xlsx) hoặc CSV vào đây, hoặc bấm để chọn</b>
          <small>Cột: {TEMPLATE.map((c) => c.header).join(' | ')}</small>
          <input type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { void readFile(e.target.files[0]); e.target.value = ''; }} />
        </label>
        <div className="card">
          <label>Hoặc dán vùng dữ liệu copy từ Excel (kèm dòng tiêu đề)
            <textarea rows={5} value={text} onChange={(e) => paste(e.target.value)} />
          </label>
        </div>
      </div>

      <details className="card">
        <summary>Cách điền file mẫu</summary>
        <table>
          <thead><tr><th>Cột</th><th>Nội dung</th><th>Ví dụ</th></tr></thead>
          <tbody>
            {COLUMNS.map((c) => <tr key={c.key}><td>{c.header}{c.required && <Req />}</td><td>{c.note}{c.optional && ' (cột tùy chọn)'}</td><td>{c.example}</td></tr>)}
          </tbody>
        </table>
      </details>

      <Alerts error={error} msg={result?.created ? 'Đã tạo phiếu nháp. Mở phiếu để gửi duyệt.' : ''} />
      {source && !result?.created && (
        <div className="alert ok">{source.name}: đọc {source.sourceRows} dòng, gộp thành {source.lines.length} dòng ngân sách.</div>
      )}
      {source?.skipped > 0 && <div className="alert warn">Đã bỏ qua {source.skipped} dòng ngân sách có tổng bằng 0.</div>}
      {source?.extra.length > 0 && <div className="alert warn">Cột ngoài mẫu được lưu kèm dòng ngân sách: {source.extra.join(', ')}.</div>}

      {fileErrors.length > 0 && (
        <div className="card">
          <h3>Lỗi trong file, sửa rồi nạp lại ({fileErrors.length})</h3>
          <div className="table-scroll tall">
            <table>
              <thead><tr><th>Dòng Excel</th><th>Lỗi</th></tr></thead>
              <tbody>{fileErrors.slice(0, 200).map((e) => <tr key={e.row}><td>{e.row}</td><td className="neg">{e.message}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}

      {lines.length > 0 && !result?.created && (
        <div className="card">
          <h3>Dữ liệu chờ nạp ({lines.length} dòng, tổng {money(Math.round(total))})</h3>
          <div className="table-scroll tall">
            <table className="edit">
              <thead>
                <tr><th>#</th>{TEXT_FIELDS.map(([f, label]) => <th key={f}>{label}</th>)}{MONTHS.map((m) => <th key={m} className="num">{m}</th>)}<th className="num">Cả năm</th><th /></tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className={bad.has(i + 1) ? 'bad' : ''}>
                    <td>{i + 1}</td>
                    {TEXT_FIELDS.map(([f, label]) => (
                      <td key={f}><input aria-label={`${label} dòng ${i + 1}`} value={l[f]} onChange={(e) => patch(i, { [f]: e.target.value })} /></td>
                    ))}
                    {l.months.map((m, n) => (
                      <td key={MONTHS[n]}><input aria-label={`${MONTHS[n]} dòng ${i + 1}`} inputMode="decimal" value={m} onChange={(e) => patch(i, { months: l.months.map((x, k) => (k === n ? e.target.value : x)) })} /></td>
                    ))}
                    <td className="num">{money(lineTotal(l.months))} {l.currency !== 'VND' && l.currency}</td>
                    <td><button type="button" className="danger" onClick={() => edit(lines.filter((_, k) => k !== i))} aria-label={`Xóa dòng ${i + 1}`}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button type="button" disabled={busy || fileErrors.length > 0} data-why="Tệp đang có lỗi. Sửa tệp rồi chọn lại." onClick={check}>Kiểm tra</button>
            <button type="button" disabled={busy || !checked} data-why="Bấm Kiểm tra và xử lý hết lỗi trước khi xác nhận nạp." onClick={() => void send(checked, false)}>Xác nhận nạp</button>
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
          {(newCodes?.costCodes.length > 0 || newCodes?.costCenters.length > 0) && (
            <p className="muted">
              {result.created ? 'Đã thêm' : 'Sẽ thêm'} vào Danh mục: {newCodes.costCodes.length} mã chi phí, {newCodes.costCenters.length} Cost Center
              {newCodes.costCenters.length > 0 && ` (${newCodes.costCenters.join(', ')})`}.
            </p>
          )}
          <table>
            <thead><tr><th>Năm</th><th>Phòng ban</th><th className="num">Số dòng</th><th className="num">Tổng quy đổi (VND)</th><th /></tr></thead>
            <tbody>
              {result.plans.map((p) => (
                <tr key={`${p.year}-${p.division}`}>
                  <td>{p.year}</td><td>{p.division}</td><td className="num">{p.lineCount}</td><td className="num">{money(p.total)}</td>
                  <td>
                    {p.id && <Link to={`/plans/${p.id}`}>Phiếu #{p.id}</Link>}
                    {p.replaces && <small className="muted">{` Thay phiếu #${p.replaces} bị trả lại`}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
