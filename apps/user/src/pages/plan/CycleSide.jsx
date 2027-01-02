// Dải bước và cột phải của màn Kỳ ngân sách: mẫu tải về, lưu ý và số tổng của kỳ.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { Icon } from '../../icons';
import { fileSize, saveFile } from '../../review';
import FilePreviewModal from './FilePreviewModal';
import { serverFile } from './openFile';
import { compact } from '../../workspace';

const day = (s) => s.split('-').reverse().join('/');
const released = (d) => d.planId && !d.fadDraft;
const SUBMITTED = (d) => released(d) && !['DRAFT', 'RETURNED'].includes(d.status);

const STEPS = [
  ['Lập phiếu', '/plans', 'Đơn vị đề xuất'],
  ['Rà soát & duyệt', '/plans', 'Khối, FAD'],
  ['Tổng hợp & áp dụng', '/consolidation'],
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
        {STEPS.map(([name, to, who], i) => {
          const state = i < at ? 'done' : i === at ? 'current' : 'todo';
          return (
            <li key={name} className={`is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <b aria-hidden="true">{state === 'done' ? <Icon name="check" size={14} /> : i + 1}</b>
              <div><Link to={to}><em>{`${i + 1}. `}</em><span>{name}</span></Link>{who && <small>{`(${who})`}</small>}</div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function TemplateCard({ cycle, onManage, onError }) {
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const path = (f) => `/budget-attachments/${f.id}/download`;
  const download = (f) => saveFile(path(f)).catch((e) => onError(e.message));
  useEffect(() => {
    api(`/budget-attachments?year=${cycle.year}`).then(setFiles).catch((e) => onError(e.message));
  }, [cycle, onError]);
  return (
    <section className="card">
      <h3>Mẫu và hướng dẫn nhanh</h3>
      <p className="card-sub">Tải mẫu chuẩn hoặc xem nhanh hướng dẫn</p>
      {!files.length && <p className="muted">Chưa có tệp mẫu nào cho kỳ này.</p>}
      <ul className="side-list">
        {files.map((f) => {
          const ext = f.name.split('.').pop().toLowerCase();
          return (
            <li key={f.id}>
              <b className={`file-type is-${ext.slice(0, 3)}`} aria-hidden="true">{ext.slice(0, 4)}</b>
              <span className="file-name">{f.name}<small>{fileSize(f.size)}</small></span>
              {ext === 'pdf'
                ? <button type="button" className="link-btn" onClick={() => setPreview(f)}>Xem nhanh</button>
                : <button type="button" className="link-btn" onClick={() => download(f)}>Tải về</button>}
            </li>
          );
        })}
      </ul>
      <button type="button" className="outline side-more" onClick={onManage}>Quản lý mẫu và hướng dẫn →</button>
      {preview && <FilePreviewModal name={preview.name} load={serverFile(path(preview))} onDownload={() => download(preview)} onClose={() => setPreview(null)} />}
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
        ? <ul className="cycle-warnings">{warnings.map((w) => <li key={w}><Icon name="alert" size={16} /><span>{w}</span></li>)}</ul>
        : <p className="muted">Không có lưu ý nào.</p>}
      <dl className="cycle-sum">
        <div><dt>Tổng dự toán đề xuất</dt><dd>{`${compact(total)} VND`}</dd></div>
        <div><dt>Tỷ lệ Phòng ban đã nộp</dt><dd>{`${rate}%`}</dd><dd className="muted">{`${submitted}/${divisions.length} Phòng ban`}</dd></div>
      </dl>
    </section>
  );
}
