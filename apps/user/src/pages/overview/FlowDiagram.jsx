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

// Hai loại hồ sơ cùng một nghiệp vụ được xem chung.
export const FLOW_GROUPS = [
  ['budget_plan', TYPES.budget_plan, ['budget_plan']],
  ['budget_adjustment', TYPES.budget_adjustment, ['budget_adjustment']],
  ['supplier', 'Nhà cung cấp', ['supplier', 'supplier_list', 'supplier_evaluation']],
  ['to_trinh', TYPES.to_trinh, ['to_trinh']],
  ['hop_dong', 'Hợp đồng, phụ lục', ['hop_dong', 'phu_luc']],
];

// Cùng phạm vi và giống hệt các bước thì gộp thành một sơ đồ.
function mergeSame(templates) {
  const cards = new Map();
  for (const t of templates) {
    const key = JSON.stringify([t.scopeType, t.scopeValue, t.steps, t.vacant]);
    if (!cards.has(key)) cards.set(key, []);
    cards.get(key).push(t);
  }
  return [...cards.values()];
}

export function TemplateDiagram({ templates, scopeText, date, linkTo }) {
  if (!templates.length) return <div className="card"><p className="muted">Chưa có quy trình.</p></div>;
  return FLOW_GROUPS.map(([group, title, types]) => {
    const own = templates.filter((t) => types.includes(t.type));
    if (!own.length) return null;
    return (
      <section className="wfd-group" key={group}>
        <h4>{title}</h4>
        {mergeSame(own).map((same) => {
          const t = same[0];
          const latest = [...same].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))[0];
          return (
            <div className="card wfd-card" key={t.id}>
              <div className="wfd-head">
                <b>{scopeText(t)}</b>
                {types.length > 1 && same.map((x) => <span key={x.type} className="badge">{TYPES[x.type]}</span>)}
                {t.vacant.length
                  ? <span className="badge TU_CHOI">{`Thiếu người: ${t.vacant.join(', ')}`}</span>
                  : <span className="badge ACTIVE">Đủ người</span>}
                <small>{latest.updatedAt ? `${date(latest.updatedAt)} · ${latest.updatedByName || '-'}` : 'Mặc định hệ thống'}</small>
                <span className="wfd-links">
                  {same.map((x) => (
                    <Link key={x.type} className="btn outline" to={linkTo(x)}>{same.length > 1 ? `Cấu hình: ${TYPES[x.type]}` : 'Cấu hình'}</Link>
                  ))}
                </span>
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
          );
        })}
      </section>
    );
  });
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
