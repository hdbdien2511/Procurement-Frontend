// Khung bên phải xem lịch sử thay đổi số. Không che màn hình: bảng vẫn thao tác được, Esc để đóng.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, money } from '../../api';
import { Icon } from '../../icons';
import { saveData } from '../../review';
import { ROLE_LABEL } from '../../status';
import { dayTime } from './flow';
import './history.css';

const keyOf = (x) => (x ? `${x.costCode}|${x.expenseType || 'BAU'}|${x.item || ''}` : '');
const FIELD = {
  amount: 'Số tiền', justification: 'Diễn giải', payForecast: 'Ước thanh toán', manualEstimate: 'Số ước nhập tay',
  outlook1: 'Định hướng năm 1', outlook2: 'Định hướng năm 2', outlook3: 'Định hướng năm 3',
};
const fieldName = (f) => (f.startsWith('item:') ? `Dòng chi tiết ${f.slice(5)}` : FIELD[f] || f);
const shown = (v) => {
  if (v === null || v === undefined) return '-';
  return typeof v === 'number' ? money(v) : String(v);
};
const diff = (a, b) => {
  if (typeof a !== 'number' || typeof b !== 'number') return null;
  const d = Math.round((b - a) * 100) / 100;
  return d < 0 ? `(${money(-d)})` : `+${money(d)}`;
};

export default function HistoryDrawer({ year, division, costCode, expenseType, item, onSelect, onClose, refreshKey }) {
  const given = costCode ? keyOf({ costCode, expenseType, item }) : '';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(given);
  const [tab, setTab] = useState(costCode ? 'line' : 'all');
  const [numbersOnly, setNumbersOnly] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    let live = true;
    setError('');
    api(`/budget-plans/history?year=${year}&division=${encodeURIComponent(division)}`)
      .then((r) => { if (live) setData(r); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [year, division, refreshKey]);

  // Bấm dòng khác trên bảng thì khung chuyển theo.
  useEffect(() => {
    if (!given) return;
    setSelected(given);
    setTab('line');
  }, [given]);

  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    // Có hộp thoại mở sau thì Esc dành cho hộp thoại. Màn lập ngân sách toàn màn hình nằm dưới khung này:
    // Esc đóng khung trước, không đóng luôn cả màn.
    const onKey = (e) => {
      const under = document.querySelector('.budget-screen') ? 1 : 0;
      if (e.key !== 'Escape' || document.querySelectorAll('.overlay').length > under) return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const lines = data?.lines || [];
  const index = Math.max(0, lines.findIndex((l) => keyOf(l) === selected));
  const line = lines[index];
  const move = (step) => {
    const next = lines[index + step];
    if (!next) return;
    setSelected(keyOf(next));
    onSelect?.(next);
  };
  const entries = (data?.entries || [])
    .filter((e) => tab === 'all' || keyOf(e) === keyOf(line))
    .filter((e) => !numbersOnly || e.field !== 'justification');

  const download = async () => {
    setError('');
    try {
      const one = tab === 'line' && line
        ? `&costCode=${encodeURIComponent(line.costCode)}&expenseType=${line.expenseType}&item=${encodeURIComponent(line.item)}` : '';
      saveData(await api(`/budget-plans/history?year=${year}&division=${encodeURIComponent(division)}${one}&format=xlsx`));
    } catch (e) {
      setError(e.message);
    }
  };

  return createPortal(
    <aside ref={box} tabIndex={-1} className="history-drawer" aria-label="Lịch sử thay đổi số">
      <div className="modal-head">
        <h3>Lịch sử thay đổi số</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
      </div>
      <div className="hd-body">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'line'} className={tab === 'line' ? 'on' : ''} onClick={() => setTab('line')}>Dòng này</button>
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>Thay đổi cả Phòng ban</button>
        </div>
        {error && <div className="alert error" role="alert">{error}</div>}
        {!data && !error && <p className="muted">Đang tải lịch sử...</p>}
        {data && tab === 'line' && line && (
          <>
            <div className="hd-line">
              <div>
                <b>{line.costCode}</b>
                <small className="muted">{[line.expenseType, line.item].filter(Boolean).join(' · ')}</small>
                <div>{line.name || '-'}</div>
              </div>
              <div className="hd-move">
                <button type="button" className="outline" disabled={index === 0} title={index === 0 ? 'Đang ở dòng đầu' : undefined} onClick={() => move(-1)}>Dòng trước</button>
                <button type="button" className="outline" disabled={index >= lines.length - 1} title={index >= lines.length - 1 ? 'Đang ở dòng cuối' : undefined} onClick={() => move(1)}>Dòng sau</button>
              </div>
            </div>
            <dl className="hd-sum">
              <div><dt>FAD phát hành</dt><dd>{shown(line.fad)}</dd></div>
              <div><dt>Hiện tại</dt><dd>{shown(line.current)}</dd></div>
              <div><dt>Chênh</dt><dd>{diff(line.fad, line.current) ?? '-'}</dd></div>
            </dl>
          </>
        )}
        {data && (
          <div className="hd-tools">
            <label className="hd-check"><input type="checkbox" checked={numbersOnly} onChange={(e) => setNumbersOnly(e.target.checked)} /> <span>Chỉ thay đổi số</span></label>
            <button type="button" className="outline" onClick={() => void download()}><Icon name="download" size={16} /> <span>Tải Excel</span></button>
          </div>
        )}
        {data && !entries.length && <p className="muted">Chưa có thay đổi nào được ghi.</p>}
        <ol className="audit-trail">
          {entries.map((e) => (
            <li key={e.id}>
              <small className="muted">{[dayTime(e.at), ROLE_LABEL[e.role] || e.role].filter(Boolean).join(' · ')}</small>
              <div><b>{e.actorName || '-'}</b></div>
              {(e.step || e.round > 1) && <small className="muted">{`Bước ${e.step || '-'} · vòng ${e.round}`}</small>}
              {tab === 'all' && <div>{[e.costCode, e.expenseType, e.item].filter(Boolean).join(' · ')}</div>}
              <div className="hd-change">
                <span>{fieldName(e.field)}</span>{': '}
                <span className="hd-old">{shown(e.oldValue)}</span>{' → '}<strong>{shown(e.newValue)}</strong>
                {diff(e.oldValue, e.newValue) && <span className="muted">{` ${diff(e.oldValue, e.newValue)}`}</span>}
              </div>
              {e.reason && <div>{`Lý do: ${e.reason}`}</div>}
            </li>
          ))}
        </ol>
      </div>
    </aside>,
    document.body,
  );
}
