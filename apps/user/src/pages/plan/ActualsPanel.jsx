import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTUAL_HEADERS, REFERENCE_HEADERS, buildActuals, buildReference } from '../../actualsTemplate';
import { api, money } from '../../api';
import { parseText } from '../../budgetTemplate';
import { Icon } from '../../icons';
import { Alerts, Skeleton, downloadCsv } from '../../ui';
import { readXlsx } from '../../xlsx';
import MonthGrid from './MonthGrid';

// Nạp thực chi: xem trước từng dòng trong tệp, xác nhận, rồi xem lại số đã nạp và lịch sử nạp.
const KINDS = {
  EXPENSE: 'Chi phí (Expense), dùng để tính ngân sách',
  PAYMENT: 'Thanh toán (Payment)',
  REFERENCE: 'Ngân sách năm đó và thực chi năm trước nữa',
};

export default function ActualsPanel({ initialYear, onImported }) {
  const [year, setYear] = useState(initialYear);
  const [kind, setKind] = useState('EXPENSE');
  const [data, setData] = useState(null);
  const [upload, setUpload] = useState(null);
  const [check, setCheck] = useState(null);
  const [open, setOpen] = useState(null);
  const [lines, setLines] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);

  const load = useCallback(() => {
    setData(null);
    api(`/budget-actuals?year=${year}`).then((r) => {
      setData(r);
      setOpen(r.divisions[0]?.division || null);
    }).catch((e) => setError(e.message));
  }, [year]);
  useEffect(() => { setUpload(null); setCheck(null); setError(''); setMsg(''); load(); }, [load]);

  useEffect(() => {
    if (!open || !data) return undefined;
    let live = true;
    setLines(null);
    api(`/budget-actuals/lines?year=${year}&division=${encodeURIComponent(open)}`)
      .then((r) => { if (live) setLines(r); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [open, data, year]);

  const reference = kind === 'REFERENCE';
  const headers = reference ? REFERENCE_HEADERS : ACTUAL_HEADERS;
  const send = async (body) => api(reference ? '/budget-actuals/reference' : '/budget-actuals/import', { method: 'POST', body });
  const clear = () => { setUpload(null); setCheck(null); setError(''); setMsg(''); };

  const readFile = async (file) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setMsg('');
    setCheck(null);
    try {
      const rows = /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : parseText(await file.text());
      const body = reference
        ? { year, fileName: file.name, rows: buildReference(rows) }
        : { year, kind, fileName: file.name, rows: buildActuals(rows, year) };
      setUpload(body);
      setCheck(await send({ ...body, dryRun: true }));
    } catch (e) {
      setUpload(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await send({ ...upload, dryRun: false });
      if (r.imported) {
        setMsg(`Đã nạp ${r.lineCount} dòng.`);
        setUpload(null);
        setCheck(null);
        load();
        onImported();
      } else setCheck(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const years = [...new Set([...[-3, -2, -1, 0].map((n) => new Date().getFullYear() + n), initialYear])].sort();
  const preview = check && !check.errorCount;
  const divisions = preview ? [...new Set(upload.rows.map((r) => r.division))].sort() : [];

  return (
    <>
      <p className="muted">Nạp tệp .xlsx hoặc CSV có các cột {headers.join(', ')}. {reference ? 'Nạp lại thì số cũ của Phòng ban trong tệp được thay.' : 'Nạp lại một tháng của Phòng ban thì số cũ của tháng đó được thay.'}</p>
      <div className="head-actions">
        <select aria-label="Loại tệp" value={kind} onChange={(e) => { setKind(e.target.value); clear(); }}>
          {Object.entries(KINDS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
        <select aria-label="Năm thực chi" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>Năm {y}</option>)}
        </select>
        <button type="button" className="outline" onClick={() => downloadCsv(reference ? 'mau-ngan-sach-nam-truoc' : kind === 'PAYMENT' ? 'mau-payment' : 'mau-expense', headers, [reference ? ['ITD', 'SW_1.1', 0, 0, 0] : [1, 'ITD', 'SW_1.1', 0]])}>
          <Icon name="download" size={16} /> Tải file mẫu
        </button>
        <button type="button" className="outline" disabled={busy} data-why="Đang xử lý tệp." onClick={() => picker.current.click()}>
          <Icon name="upload" size={16} /> Chọn tệp
        </button>
        <input ref={picker} type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { void readFile(e.target.files[0]); e.target.value = ''; }} />
      </div>
      <Alerts error={error} msg={msg} />

      {check?.errorCount > 0 && (
        <>
          <div className="alert error">Tệp có {check.errorCount} lỗi. Sửa tệp rồi chọn lại.</div>
          <div className="table-scroll tall">
            <table>
              <thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead>
              <tbody>{check.errors.map((e, i) => <tr key={i}><td>{e.row}</td><td className="neg">{e.message}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}

      {preview && (
        <section className="preview-box">
          <h4>Xem trước tệp, chưa nạp</h4>
          <div className={`alert ${check.replaced ? 'warn' : 'ok'}`}>
            {upload.fileName}: {check.lineCount} dòng, tổng {money(check.total)} VND.
            {check.replaced > 0 && ` Sẽ thay ${check.replaced} dòng đã nạp trước.`}
          </div>
          {!reference && divisions.map((code) => (
            <div key={code}>
              <p><b>{`Phòng ban ${code}`}</b></p>
              <MonthGrid rows={upload.rows.filter((r) => r.division === code)} />
            </div>
          ))}
          <div className="head-actions">
            <button type="button" className="outline" onClick={() => { setUpload(null); setCheck(null); }}>Bỏ tệp này</button>
            <button type="button" disabled={busy} data-why="Đang xử lý tệp." onClick={() => void confirm()}>Xác nhận nạp</button>
          </div>
        </section>
      )}

      <h4>{`Số đã nạp của năm ${year}`}</h4>
      {data && kind !== 'EXPENSE' ? (
        !(reference ? data.references : data.payments).length ? <p className="empty">Chưa nạp tệp loại này cho năm đã chọn.</p> : (
          <table>
            <thead>
              <tr>
                <th>Phòng ban</th>
                {reference ? <><th className="num">Số mã</th><th className="num">Ngân sách gốc</th><th className="num">Điều chỉnh</th><th className="num">Thực chi năm trước</th></>
                  : <><th className="num">Số tháng</th><th className="num">Tổng (VND)</th></>}
              </tr>
            </thead>
            <tbody>
              {(reference ? data.references : data.payments).map((d) => (
                <tr key={d.division}>
                  <td>{d.division}</td>
                  {reference ? <><td className="num">{d.lines}</td><td className="num">{money(d.original)}</td><td className="num">{money(d.adjustment)}</td><td className="num">{money(d.priorActual)}</td></>
                    : <><td className="num">{d.months}</td><td className="num">{money(d.total)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : !data ? <Skeleton /> : !data.divisions.length ? <p className="empty">Chưa nạp thực chi năm này.</p> : (
        <>
          <div className="tabs" role="group" aria-label="Chọn Phòng ban">
            {data.divisions.map((d) => (
              <button key={d.division} type="button" className={d.division === open ? 'on' : ''} aria-pressed={d.division === open} onClick={() => setOpen(d.division)}>
                {`${d.division}: ${money(d.total)}`}
              </button>
            ))}
          </div>
          {lines ? <MonthGrid rows={lines} /> : <Skeleton />}
          <h4>Lịch sử nạp</h4>
          <table>
            <thead><tr><th>Tệp</th><th>Người nạp</th><th>Lúc</th><th className="num">Số dòng</th><th className="num">Tổng (VND)</th></tr></thead>
            <tbody>
              {data.batches.map((b) => (
                <tr key={b.id}>
                  <td>{b.fileName || '-'}</td>
                  <td>{b.importedBy}</td>
                  <td>{new Date(b.importedAt).toLocaleString('vi-VN')}</td>
                  <td className="num">{b.rowCount}</td>
                  <td className="num">{money(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
