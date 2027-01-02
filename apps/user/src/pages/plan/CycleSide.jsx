// Dải bước và cột phải của màn Kỳ ngân sách: mẫu tải về, lưu ý và số tổng của kỳ.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { Icon } from '../../icons';
import { saveFile } from '../../review';
import { compact } from '../../workspace';

const day = (s) => s.split('-').reverse().join('/');
const released = (d) => d.planId && !d.fadDraft;
const SUBMITTED = (d) => released(d) && !['DRAFT', 'RETURNED'].includes(d.status);

const STEPS = [
  ['Lập phiếu', '/plans'],
  ['Rà soát & duyệt', '/plans'],
  ['Tổng hợp & Áp dụng', '/consolidation'],
  ['Số dư ngân sách', '/control'],
  ['Điều chỉnh khi cần', '/adjustments'],
];

export function CycleFlow({ divisions }) {
  const all = (test) => divisions.length > 0 && divisions.every(test);
  let at = 0;
  if (all(released)) at = 1;
  if (at === 1 && all((d) => ['APPROVED', 'ACTIVE'].includes(d.status))) at = 2;
  if (at === 2 && all((d) => d.status === 'ACTIVE')) at = 3;
  return (
    <nav className="card cycle-flow" aria-label="Các bước của kỳ ngân sách">
      <ol className="chevrons">
        {STEPS.map(([name, to], i) => {
          const state = i < at ? 'done' : i === at ? 'current' : 'todo';
          return (
            <li key={name} className={`is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <b aria-hidden="true">{state === 'done' ? <Icon name="check" size={14} /> : i + 1}</b>
              <div><Link to={to}>{name}</Link></div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function TemplateCard({ cycle, onManage, onError }) {
  const [files, setFiles] = useState([]);
  useEffect(() => {
    api(`/budget-attachments?year=${cycle.year}`).then(setFiles).catch((e) => onError(e.message));
  }, [cycle, onError]);
  return (
    <section className="card">
      <h3>Mẫu và hướng dẫn</h3>
      {!files.length && <p className="muted">Chưa có tệp mẫu nào cho kỳ này.</p>}
      <ul className="side-list">
        {files.map((f) => (
          <li key={f.id}>
            <span className="file-name"><Icon name="file" size={16} /> {f.name}</span>
            <button type="button" className="link-btn" onClick={() => saveFile(`/budget-attachments/${f.id}/download`).catch((e) => onError(e.message))}>Tải về</button>
          </li>
        ))}
      </ul>
      <button type="button" className="outline side-more" onClick={onManage}>Quản lý mẫu và hướng dẫn</button>
    </section>
  );
}

// Chỉ nêu điều đúng với dữ liệu đang có của kỳ.
export function WarningCard({ cycle, divisions }) {
  const today = new Date().toLocaleDateString('en-CA');
  const due = cycle.deadlines.departmentSubmit;
  const open = cycle.status !== 'CLOSED';
  const noReceiver = divisions.filter((d) => !released(d) && !d.receivers.length).map((d) => d.code);
  const returned = divisions.filter((d) => released(d) && d.status === 'RETURNED').map((d) => d.code);
  const submitted = divisions.filter(SUBMITTED).length;
  const late = open && due && due < today ? divisions.length - submitted : 0;
  const warnings = [
    open && !due && 'Chưa đặt hạn Phòng ban nộp.',
    open && !cycle.previousActualDivisions && `Chưa có thực chi năm ${cycle.year - 1} để so sánh.`,
    open && noReceiver.length && `Chưa có người nhận phiếu: ${noReceiver.join(', ')}.`,
    returned.length && `Phiếu bị trả lại: ${returned.join(', ')}.`,
    late > 0 && `${late} Phòng ban chưa nộp đã quá hạn ${day(due)}.`,
    open && cycle.publishRequest && `Đang chờ duyệt phát hành: ${cycle.publishRequest.divisions.join(', ')}.`,
  ].filter(Boolean);
  const total = divisions.reduce((s, d) => s + (d.planId ? d.total : 0), 0);
  const rate = divisions.length ? Math.round((submitted / divisions.length) * 100) : 0;
  return (
    <section className="card">
      <h3>{`Cảnh báo và lưu ý kỳ ${cycle.year}`}</h3>
      {warnings.length
        ? <ul className="cycle-warnings">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        : <p className="muted">Không có lưu ý nào.</p>}
      <dl className="cycle-sum">
        <div><dt>Tổng dự toán đề xuất</dt><dd>{`${compact(total)} VND`}</dd></div>
        <div><dt>Tỷ lệ Phòng ban đã nộp</dt><dd>{`${rate}%`}</dd><dd className="muted">{`${submitted}/${divisions.length} Phòng ban`}</dd></div>
      </dl>
    </section>
  );
}
