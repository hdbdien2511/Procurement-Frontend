// Sơ đồ node cho trang Tổng quan quy trình: mẫu luồng đã cấu hình và hồ sơ đang chạy.
import { Link } from 'react-router-dom';
import { Badge, Duty, DUTY, kindOf, ROLE_LABEL } from '../../status';
import { TYPES } from '../Workflows';

const REVIEW_TYPES = ['to_trinh', 'hop_dong', 'phu_luc'];
const roleName = (code) => ROLE_LABEL[code] || code;
const endText = (type) => (REVIEW_TYPES.includes(type) ? 'Chuyển vòng ký' : 'Hoàn tất');
const code = (kind) => DUTY[kind]?.[0] || '';

function Start() {
  return (
    <li className="wfd-node edge">
      <b><Duty kind="L" /> Gửi hồ sơ</b>
      <small>Người lập hồ sơ</small>
    </li>
  );
}

export function TemplateDiagram({ templates, scopeText, date, linkTo }) {
  if (!templates.length) return <div className="card"><p className="muted">Chưa có quy trình.</p></div>;
  return [...new Set(templates.map((t) => t.type))].map((type) => (
    <section className="wfd-group" key={type}>
      <h4>{TYPES[type]}</h4>
      {templates.filter((t) => t.type === type).map((t) => (
        <div className="card wfd-card" key={t.id}>
          <div className="wfd-head">
            <b>{scopeText(t)}</b>
            {t.vacant.length
              ? <span className="badge TU_CHOI">{`Thiếu người: ${t.vacant.join(', ')}`}</span>
              : <span className="badge ACTIVE">Đủ người</span>}
            <small>{t.updatedAt ? `${date(t.updatedAt)} · ${t.updatedByName || '-'}` : 'Mặc định hệ thống'}</small>
            <Link className="btn outline" to={linkTo(t)}>Cấu hình</Link>
          </div>
          <ol className="wfd">
            <Start />
            {!t.steps.length && (
              <li className="wfd-node edge">
                <b>Không có bước phê duyệt</b>
                <small>Rà soát đạt là chuyển ký</small>
              </li>
            )}
            {t.steps.map((s, i) => (
              <li key={i} className={`wfd-node ${code(s.kind)} ${t.vacant.includes(s.name) ? 'vacant' : ''}`}>
                <b><Duty kind={s.kind} /> {s.name}</b>
                {roleName(s.role) !== s.name && <small>{roleName(s.role)}</small>}
                <small>{s.people?.length ? s.people.join(', ') : t.vacant.includes(s.name) ? 'Chưa có người xử lý' : ''}</small>
                {s.slaDays && <small>{`SLA ${s.slaDays} ngày làm việc`}</small>}
                {s.externalRole && <small>Ký ngoài hệ thống</small>}
              </li>
            ))}
            <li className="wfd-node edge"><b>{endText(t.type)}</b></li>
          </ol>
        </div>
      ))}
    </section>
  ));
}

export function RunningDiagram({ running, date }) {
  if (!running.length) return <div className="card"><p className="muted">Không có hồ sơ đang chạy.</p></div>;
  return running.map((r) => {
    const current = r.stepNo ? r.stepNo - 1 : -1;
    return (
      <div className="card wfd-card" key={`${r.type}-${r.id}`}>
        <div className="wfd-head">
          <b>{r.code}</b>
          <span className="muted">{TYPES[r.type]}</span>
          {r.division && <span className="muted">{r.division}</span>}
          <Badge status={r.status} />
          <small>{`Gửi ngày ${date(r.since)}`}</small>
          {r.dueAt && <small className={r.overdue ? 'neg' : ''}>{`Hạn ${date(r.dueAt)}`}{r.overdue ? ' (quá hạn)' : ''}</small>}
        </div>
        <ol className="wfd">
          <Start />
          {current < 0 && <li className="wfd-node current"><b>Ngoài bước duyệt</b><small>Đang chờ xử lý</small></li>}
          {(r.steps || []).map((s, i) => {
            const state = i < current ? 'done' : i > current ? 'todo' : 'current';
            const kind = s.kind || kindOf(r.steps, i);
            return (
              <li key={i} className={`wfd-node ${state} ${state === 'current' && r.overdue ? 'late' : ''}`}>
                <b><Duty kind={kind} /> {s.name}</b>
                {roleName(s.role) !== s.name && <small>{roleName(s.role)}</small>}
                <small>{state === 'done' ? 'Đã qua' : state === 'todo' ? 'Chưa đến' : r.people.join(', ') || 'Chưa có người xử lý'}</small>
              </li>
            );
          })}
          <li className="wfd-node edge todo"><b>{endText(r.type)}</b></li>
        </ol>
      </div>
    );
  });
}
