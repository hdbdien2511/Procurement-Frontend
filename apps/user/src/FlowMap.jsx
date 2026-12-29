import { useEffect, useState } from 'react';
import { api } from './api';
import { Duty, ROLE_LABEL } from './status';
import { Skeleton } from './ui';

// Cách xử lý và kết quả cuối của từng loại hồ sơ.
const TYPES = {
  budget_plan: { back: 'Trả lại người lập kèm nhận xét', sign: true, end: 'FAD áp dụng chính thức, ngân sách vào Budget Control' },
  budget_adjustment: { back: 'Từ chối kèm lý do', end: 'Số dư các dòng ngân sách được cập nhật' },
  supplier: { back: 'Từ chối kèm lý do', end: 'Nhà cung cấp vào danh mục được dùng' },
  supplier_evaluation: { back: 'Từ chối kèm lý do', end: 'Ghi nhận điểm và hạng nhà cung cấp' },
};
const KIND_ACTION = { CONTROL: 'Kiểm tra hồ sơ, đồng ý để chuyển bước sau', APPROVE: 'Phê duyệt' };
const STATE_LABEL = { done: 'Đã xong', current: 'Đang chờ xử lý', todo: 'Chưa đến', returned: 'Đã trả lại', rejected: 'Đã từ chối', cancelled: 'Đã hủy' };

const date = (v) => new Date(v).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dateTime = (v) => `${date(v)} ${new Date(v).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;

function Node({ state, mark, title, mine, children }) {
  return (
    <li className={`flow-node is-${state}`}>
      <b aria-hidden="true">{mark}</b>
      <div>
        <h4>{title}{mine && <span className="flow-mine">{state === 'current' ? 'Đến lượt bạn' : 'Bạn xử lý bước này'}</span>}</h4>
        {children}
      </div>
    </li>
  );
}

const Row = ({ label, children }) => <p><span>{label}</span><span>{children}</span></p>;

// url: đường dẫn lấy lưu đồ; body: gửi POST để xem trước khi hồ sơ chưa lưu; reloadKey: đổi thì tải lại.
export default function FlowMap({ type, url, body, reloadKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const payload = body ? JSON.stringify(body) : '';

  useEffect(() => {
    let live = true;
    setError('');
    // Chờ ngừng gõ rồi mới xem trước.
    const timer = setTimeout(() => {
      api(url, payload ? { method: 'POST', body: JSON.parse(payload) } : undefined)
        .then((r) => { if (live) setData(r); })
        .catch((e) => { if (live) { setData(null); setError(e.message); } });
    }, payload ? 400 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [url, payload, reloadKey]);

  if (error) return <div className="alert warn">{error}</div>;
  if (!data) return <Skeleton />;
  if (data.problem) return <div className="alert warn">{data.problem}</div>;

  const t = TYPES[type];
  const finished = ['APPROVED', 'ACTIVE'].includes(data.status);
  const o = data.options || {};
  return (
    <section className="flow-map">
      <h3>{data.preview ? 'Quy trình dự kiến sau khi gửi' : 'Lưu đồ xử lý'}</h3>
      <ol>
        <Node state={data.preview ? 'current' : 'done'} mark={data.preview ? '•' : '✓'} title={<><Duty kind="L" /> {o.prepareName || 'Lập và gửi hồ sơ'}</>}>
          {o.creatorRole && <Row label="Vai trò">{ROLE_LABEL[o.creatorRole] || o.creatorRole}</Row>}
          <Row label="Người xử lý">Người lập hồ sơ</Row>
        </Node>
        {data.steps.map((s, i) => {
          const overdue = s.state === 'current' && s.dueAt && new Date(s.dueAt) < new Date();
          return (
            <Node key={s.id} state={s.state} mark={s.state === 'done' ? '✓' : i + 1} mine={s.mine} title={<><Duty kind={s.kind} /> {s.name}</>}>
              <Row label="Vai trò">{ROLE_LABEL[s.role] || s.roleName || s.role}</Row>
              <Row label="Người xử lý">
                {s.actorName
                  ? `${s.actorName}${s.onBehalfName ? ` (thay ${s.onBehalfName})` : ''}`
                  : s.people.join(', ') || 'Chưa có người đủ điều kiện, liên hệ quản trị'}
              </Row>
              <Row label="Cách xử lý">{KIND_ACTION[s.kind]}; không đạt thì {t.back.toLowerCase()}</Row>
              <Row label="SLA">
                {s.slaDays} ngày làm việc
                {s.state === 'current' && s.dueAt && <em className={overdue ? 'neg' : ''}> · hạn {date(s.dueAt)}{overdue ? ' (quá hạn)' : ''}</em>}
                {s.state === 'done' && s.actedAt && <em> · xong lúc {dateTime(s.actedAt)}</em>}
              </Row>
              <Row label="Trạng thái">{STATE_LABEL[s.state]}</Row>
            </Node>
          );
        })}
        {t.sign && o.approval !== 'SYSTEM' && (
          <Node state={finished ? 'done' : data.status === 'CHO_KY' ? 'current' : 'todo'} mark={finished ? '✓' : data.steps.length + 1} title={o.approveName || 'Phê duyệt bằng bản ký'}>
            {o.confirmRole && <Row label="Vai trò">{ROLE_LABEL[o.confirmRole] || o.confirmRole}</Row>}
            <Row label="Người xử lý">{data.signers?.actorName || data.signers?.people.join(', ') || 'Chưa có người đủ điều kiện, liên hệ quản trị'}</Row>
            <Row label="Cách xử lý">FAD đính bản đã ký, không cần xác nhận</Row>
          </Node>
        )}
        <Node state={finished ? 'done' : 'todo'} mark={finished ? '✓' : '⚑'} title="Hoàn tất">
          <Row label="Kết quả">{t.end}</Row>
        </Node>
      </ol>
    </section>
  );
}

const PART = {
  FINANCE: { name: 'Rà soát tài chính', team: (docType) => (docType === 'TO_TRINH' ? ROLE_LABEL.FAD_CHECKER_1 : ROLE_LABEL.FAD_ACCOUNTANT) },
  LEGAL: { name: 'Rà soát pháp lý', team: () => ROLE_LABEL.LEGAL_REVIEWER },
};
const PART_STATE = { CHO_NHAN: ['current', 'Chờ nhận'], DANG_XEM: ['current', 'Đang xem'], DAT: ['done', 'Đạt'], BO_SUNG: ['returned', 'Yêu cầu bổ sung'], TU_CHOI: ['rejected', 'Từ chối'], DA_DONG: ['cancelled', 'Đã đóng'] };

// Lưu đồ hồ sơ rà soát: các phần chạy song song, lấy từ chính dữ liệu chi tiết hồ sơ.
export function ReviewFlowMap({ item, userId }) {
  const done = ['DAT_YEU_CAU', 'DA_KY_DUYET', 'KHONG_DUYET'].includes(item.status);
  const signState = { DAT_YEU_CAU: 'current', DA_KY_DUYET: 'done', KHONG_DUYET: 'rejected' }[item.status] || 'todo';
  return (
    <section className="flow-map">
      <h3>Lưu đồ xử lý</h3>
      <ol>
        <Node state="done" mark="✓" title="Gửi hồ sơ">
          <Row label="Người xử lý">Người đề xuất</Row>
        </Node>
        {!item.parts.length && (
          <Node state="current" mark="1" title="Điều phối phân loại hồ sơ">
            <Row label="Vai trò">{ROLE_LABEL.REVIEW_LEAD}</Row>
          </Node>
        )}
        {item.parts.map((p, i) => {
          const [state, label] = PART_STATE[p.status] || ['todo', p.status];
          return (
            <Node key={p.id} state={state} mark={state === 'done' ? '✓' : i + 1} mine={state === 'current' && (p.assigneeId === userId || p.canClaim)} title={PART[p.part]?.name || p.part}>
              <Row label="Vai trò">{PART[p.part]?.team(item.docType)}</Row>
              <Row label="Người xử lý">{p.assigneeName || 'Chưa có người nhận'}</Row>
              <Row label="Cách xử lý">Nhận phiếu, rà soát tệp, kết luận Đạt, Yêu cầu bổ sung hoặc Từ chối{item.parts.length > 1 ? ' (chạy song song)' : ''}</Row>
              <Row label="SLA">
                {item.slaHours ? `${item.slaHours} giờ làm việc` : '-'}
                {state === 'current' && p.dueAt && <em className={p.overdue ? 'neg' : ''}> · hạn {dateTime(p.dueAt)}{p.overdue ? ' (quá hạn)' : ''}</em>}
              </Row>
              <Row label="Trạng thái">{label}</Row>
            </Node>
          );
        })}
        <Node state={done ? 'done' : 'todo'} mark={done ? '✓' : '⚑'} title="Trả kết quả cho người đề xuất">
          <Row label="Kết quả">Đủ điều kiện để trình ký. Cần bổ sung thì nộp bản mới vào chính hồ sơ này</Row>
        </Node>
        <Node state={signState} mark={signState === 'done' ? '✓' : '⚑'} title="Ký và xác nhận">
          <Row label="Người xử lý">Người đề xuất đính bản đã ký, FAD kiểm tra và xác nhận</Row>
          <Row label="Cách xử lý">Ký ngoài hệ thống theo thẩm quyền; cấp ký yêu cầu sửa thì quay lại vòng rà soát</Row>
        </Node>
      </ol>
    </section>
  );
}
