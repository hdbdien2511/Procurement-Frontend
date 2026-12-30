import { useState } from 'react';
import { money } from '../../api';
import { PART_LABEL, dateTime, docLabel } from '../../review';
import { ROLE_LABEL } from '../../status';
import { Modal } from '../../ui';

const PART_ROLE = {
  FINANCE: (docType) => ROLE_LABEL[docType === 'TO_TRINH' ? 'FAD_CHECKER_1' : 'FAD_ACCOUNTANT'],
  LEGAL: () => ROLE_LABEL.LEGAL_REVIEWER,
};

export function routeSteps(route, userName) {
  if (!route) return [];
  return [
    { key: 'submit', no: 1, name: 'Lập và gửi', people: [userName], role: 'Người lập' },
    ...route.parts.map((p) => ({ key: p.part, no: 2, name: `Rà soát ${PART_LABEL[p.part]}`, people: p.people, role: PART_ROLE[p.part]?.(route.docType), sla: route.slaHours })),
    ...(route.approval === 'SYSTEM'
      ? route.approvalSteps.map((s, i) => ({
        key: `approval-${s.id}`, no: 3 + i, name: s.name, people: s.people,
        role: `${ROLE_LABEL[s.role] || s.role}${s.minAmount === null ? '' : ` · chỉ khi trên ${money(s.minAmount)} VND`}${s.maxAmount === null || s.maxAmount === undefined ? '' : ` · chỉ khi đến ${money(s.maxAmount)} VND`} · ${s.slaDays} ngày làm việc`,
      }))
      : [
        { key: 'sign', no: 3, name: 'Ký theo thẩm quyền', people: [userName], role: 'Ký ngoài hệ thống, người lập đính bản ký' },
        { key: 'confirm', no: 4, name: 'FAD xác nhận', people: route.confirmers, role: 'Xác nhận bản ký' },
      ]),
  ];
}

export default function AutoRoutingPreviewBar({ route, error, steps, meta }) {
  const [matrix, setMatrix] = useState(false);
  const short = steps.some((s) => !s.people.length);
  return (
    <section className="card">
      <div className="preview-head">
        <div>
          <h3>Luồng phê duyệt dự kiến khi gửi</h3>
          <small>Tự động theo Loại hồ sơ, gồm người đủ điều kiện và SLA từng bước.</small>
        </div>
        <span className="row-actions">
          {route && <span className={`badge ${short ? 'TU_CHOI' : 'ACTIVE'}`}>{short ? 'Thiếu người xử lý' : 'Đủ người xử lý'}</span>}
          {route && <button type="button" className="outline" onClick={() => setMatrix(true)}>Xem ma trận SLA</button>}
        </span>
      </div>
      {error && <div className="alert warn">{error}</div>}
      {!route && !error && <p className="muted">Chọn loại hồ sơ để xem luồng.</p>}
      {short && <div className="alert error" role="alert">Có bước chưa có người đủ điều kiện nên chưa gửi được. Liên hệ quản trị để phân quyền.</div>}
      {route && (
        <>
          <ol className="route-chain">
            {steps.map((s) => (
              <li key={s.key} className={s.people.length ? '' : 'short'}>
                <b>{`${s.no}. ${s.name}`}</b>
                <span>{s.people.join(', ') || 'Chưa có người đủ điều kiện'}</span>
                <small>{s.role}{s.sla ? ` · ${s.sla} giờ làm việc` : ''}</small>
              </li>
            ))}
          </ol>
          <small>{`Hạn rà soát dự kiến: ${dateTime(route.dueAt)}. Các phần cùng số bước chạy song song.`}</small>
        </>
      )}
      {matrix && (
        <Modal title="Ma trận SLA" onClose={() => setMatrix(false)}>
          <table>
            <thead><tr><th>Loại hồ sơ</th><th>Phần rà soát</th><th className="num">SLA (giờ làm việc)</th></tr></thead>
            <tbody>
              {route.matrix.map((m) => (
                <tr key={m.docType}><td>{docLabel(meta, m.docType)}</td><td>{m.parts.map((p) => PART_LABEL[p]).join(', ')}</td><td className="num">{m.slaHours}</td></tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </section>
  );
}
