// Dùng chung cho các màn hình rà soát hồ sơ (QT-03).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { Badge, STATUS_LABEL } from './status';

export const CASE_STATUSES = ['MOI_NHAN', 'DANG_REVIEW', 'CHO_BO_SUNG', 'CHO_CHOT', 'CHO_VENDOR', 'DAT_YEU_CAU', 'CHO_DUYET', 'TU_CHOI', 'DA_HUY', 'DA_GOP', 'DA_KY_DUYET', 'HOAN_TAT', 'KHONG_DUYET'];
export const ENDED_STATUSES = ['DAT_YEU_CAU', 'CHO_DUYET', 'TU_CHOI', 'DA_HUY', 'DA_GOP', 'DA_KY_DUYET', 'HOAN_TAT', 'KHONG_DUYET'];
export const PART_LABEL = { FINANCE: 'Tài chính', LEGAL: 'Pháp chế' };
export const CHANNEL_LABEL = { PORTAL: 'Portal', EMAIL: 'Email' };
export const RESULT_LABEL = { DAT: 'Đạt', BO_SUNG: 'Yêu cầu bổ sung', TU_CHOI: 'Từ chối' };

const two = { day: '2-digit', month: '2-digit', year: 'numeric' };
export const day = (v) => (v ? new Date(v).toLocaleDateString('vi-VN', two) : '-');
export const dateTime = (v) => (v ? `${day(v)} ${new Date(v).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : '-');
export const docLabel = (meta, code) => meta?.docTypes.find((t) => t.code === code)?.label || code || 'Chưa phân loại';
export const fileSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`);

export function useMeta(onError) {
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    api('/review/meta').then(setMeta).catch((e) => onError?.(e.message));
  }, []);
  return meta;
}

// Gửi một lần, giữ lỗi để hiện ngay trong hộp thoại.
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, submit };
}

export function checkFiles(files, limits) {
  if (!limits) return '';
  const bad = files.find((f) => !limits.extensions.some((x) => f.name.toLowerCase().endsWith(x)));
  if (bad) return `"${bad.name}" không đúng định dạng. Chỉ nhận ${limits.extensions.join(', ')}.`;
  const big = files.find((f) => f.size > limits.maxFileBytes);
  if (big) return `"${big.name}" vượt ${fileSize(limits.maxFileBytes)} mỗi tệp.`;
  if (files.reduce((s, f) => s + f.size, 0) > limits.maxTotalBytes) return `Tổng dung lượng vượt ${fileSize(limits.maxTotalBytes)} mỗi lần gửi.`;
  return '';
}

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.onerror = () => reject(new Error(`Không đọc được tệp "${file.name}".`));
  reader.readAsDataURL(file);
});

export const encodeFiles = (files) => Promise.all(files.map(async (f) => ({ name: f.name, contentBase64: await toBase64(f) })));

export const downloadFile = (fileId) => saveFile(`/review/files/${fileId}`);

export async function saveFile(path) {
  saveData(await api(path));
}

export function saveData(f) {
  const bytes = Uint8Array.from(atob(f.contentBase64), (ch) => ch.charCodeAt(0));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: f.mime || 'application/octet-stream' }));
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// limits = null: không kiểm tra ở trình duyệt, để máy chủ xử lý.
export function FilePicker({ limits, files, onChange, label = 'Tệp đính kèm' }) {
  const problem = checkFiles(files, limits);
  return (
    <div className="full">
      <label>{label}
        <input type="file" multiple accept={limits?.extensions.join(',')} onChange={(e) => onChange(Array.from(e.target.files))} />
      </label>
      {limits && <small>Nhận {limits.extensions.join(', ')}; tối đa {fileSize(limits.maxFileBytes)}/tệp, {fileSize(limits.maxTotalBytes)}/lần gửi.</small>}
      {files.length > 0 && <ul className="file-list">{files.map((f, i) => <li key={i}>{f.name} <span className="muted">({fileSize(f.size)})</span></li>)}</ul>}
      {problem && <div className="alert error" role="alert">{problem}</div>}
    </div>
  );
}

const partsText = (r) => (r.parts || [])
  .map((p) => `${PART_LABEL[p.part] || p.part}: ${STATUS_LABEL[p.status] || p.status}${p.assigneeName ? ` (${p.assigneeName})` : ''}`)
  .join('; ') || (r.status === 'MOI_NHAN' ? 'Chờ phân loại' : '');

export const caseColumns = (meta) => [
  { key: 'code', label: 'Mã hồ sơ', render: (r) => <Link to={`/review/cases/${r.id}`}>{r.code}</Link> },
  {
    key: 'title',
    label: 'Tiêu đề',
    render: (r) => <>{r.urgent && <span className="badge TU_CHOI">Khẩn</span>}{r.title}</>,
  },
  { key: 'docType', label: 'Loại', value: (r) => docLabel(meta, r.docType) },
  { key: 'status', label: 'Trạng thái', value: (r) => STATUS_LABEL[r.status] || r.status, render: (r) => <Badge status={r.status} /> },
  { key: 'round', label: 'Vòng', num: true },
  {
    key: 'parts',
    label: 'Phiếu rà soát',
    value: partsText,
    render: (r) => (r.parts?.length
      ? r.parts.map((p) => (
        <div key={p.part}>{PART_LABEL[p.part] || p.part}: <Badge status={p.status} />{p.assigneeName && <span className="muted">{p.assigneeName}</span>}</div>
      ))
      : <span className="muted">{partsText(r) || '-'}</span>),
  },
  { key: 'channel', label: 'Kênh', value: (r) => CHANNEL_LABEL[r.channel] || r.channel },
  {
    key: 'dueAt',
    label: 'Hạn rà soát',
    value: (r) => r.dueAt || '',
    render: (r) => <>{dateTime(r.dueAt)}{r.overdue && <span className="badge TU_CHOI">Quá hạn</span>}</>,
  },
  { key: 'updatedAt', label: 'Cập nhật', value: (r) => r.updatedAt || '', render: (r) => dateTime(r.updatedAt) },
];
