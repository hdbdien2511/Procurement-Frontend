// Xem luồng phê duyệt dạng sơ đồ: các cột giai đoạn nối tiếp nhau, và đường đi của từng khoảng số tiền.
import { Icon } from '../icons';

const two = (n) => String(n).padStart(2, '0');
const AVATARS = 4;
const initial = (name) => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).pop().charAt(0).toUpperCase();

// Người phụ trách của một bước, gộp mọi Phòng ban.
function People({ row }) {
  const groups = row.groups || [];
  const names = [...new Set(groups.flatMap((g) => g.names))];
  const short = groups.filter((g) => g.warn);
  const note = groups.find((g) => g.note)?.note;
  return (
    <>
      {names.length > 0 && (
        <span className="fc-people" title={names.join(', ')}>
          <span className="fc-avatars" aria-hidden="true">{names.slice(0, AVATARS).map((n) => <i key={n}>{initial(n)}</i>)}</span>
          <span>{names.length === 1 ? names[0] : `${names.length} người`}</span>
        </span>
      )}
      {!names.length && note && <span className="fc-note">{note}</span>}
      {short.length > 0 && (
        <span className="fc-warn">
          <Icon name="alert" size={14} />
          <span>{short.flatMap((g) => g.divisions).length ? `Chưa có người: ${short.flatMap((g) => g.divisions).length} Phòng ban` : 'Chưa có người'}</span>
        </span>
      )}
    </>
  );
}

function Node({ row, open, onSelect }) {
  const inside = (
    <>
      <span className="fc-title">{row.no !== null && <i>{two(row.no)}</i>}<b>{row.name}</b></span>
      <span className="fc-role">{row.role}</span>
      <People row={row} />
      {(row.sla || row.back || row.external) && (
        <span className="fc-meta">
          {row.sla && <span>{row.sla}</span>}
          {row.back && <span>{row.back}</span>}
          {row.external && <span>Cho ký ngoài hệ thống</span>}
        </span>
      )}
    </>
  );
  const className = `fc-node k-${row.kind || 'l'} ${row.missing ? 'missing' : ''} ${row.skip ? 'skipped' : ''} ${open ? 'open' : ''}`;
  if (row.fixed) return <div className={className} id={`flow-row-${row.id}`}>{inside}</div>;
  return <button type="button" className={className} id={`flow-row-${row.id}`} aria-expanded={open} onClick={() => onSelect(row.id)}>{inside}</button>;
}

// Bước có điều kiện: khung nét đứt ghi điều kiện, không thỏa thì đi thẳng xuống bước dưới.
function Stop({ row, openId, onSelect }) {
  const node = <Node row={row} open={openId === row.id} onSelect={onSelect} />;
  if (!row.when?.length) return node;
  return (
    <div className="fc-branch">
      <div className="fc-ask"><b>Chỉ đi qua khi</b>{row.when.map((t) => <span key={t}>{t}</span>)}</div>
      {node}
      <div className="fc-pass">Không thỏa: bỏ qua, đi tiếp</div>
    </div>
  );
}

export default function FlowChart({ rows, lanes, openId, onSelect, children }) {
  // Mỗi giai đoạn một cột, theo đúng thứ tự hồ sơ đi qua.
  const phases = [];
  for (const row of rows) {
    const last = phases[phases.length - 1];
    if (last?.name === row.phase) last.rows.push(row);
    else phases.push({ name: row.phase, rows: [row] });
  }
  return (
    <div className="fc-wrap">
      <ol className="fc">
        {phases.map((phase, n) => (
          <li className="fc-phase" key={phase.name}>
            <h4><i>{n + 1}</i><span>{phase.name}</span></h4>
            <ol>
              {phase.rows.map((row, i) => (
                <li key={row.id} className={row.parallel && phase.rows[i - 1]?.parallel ? 'with-previous' : ''}>
                  {row.parallel && phase.rows[i - 1]?.parallel && <small className="muted">Chạy song song với bước trên</small>}
                  <Stop row={row} openId={openId} onSelect={onSelect} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      {children}
      {lanes && (
        <>
          <h4>Đường đi theo số tiền (VND)</h4>
          {lanes.length === 1 && <p className="muted">Chưa có bước nào đặt ngưỡng tiền, mọi giá trị đi cùng một đường. Đặt ngưỡng trong phần Sửa của bước.</p>}
          {lanes.length > 1 && lanes.map((lane) => (
            <div className="fc-lane" key={lane.label}>
              <div className="fc-range">
                <b>{lane.label}</b>
                <small>{`${lane.ids.size} bước duyệt`}</small>
                <small>{`${lane.days} ngày làm việc`}</small>
                {lane.lacksApprove && <small className="neg">Thiếu bước Phê duyệt</small>}
              </div>
              <ol>
                {rows.filter((r) => !r.step || lane.ids.has(r.id)).map((r) => (
                  <li key={r.id} className={`${r.byAmount ? 'by-amount' : ''} ${r.missing ? 'missing' : ''}`}>
                    {r.missing && <Icon name="alert" size={13} />}
                    {r.no !== null && <i>{two(r.no)}</i>}
                    <span>{r.name}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
          {lanes.length > 1 && <p className="muted">Ô viền đậm là bước chỉ có ở một số khoảng tiền.</p>}
        </>
      )}
    </div>
  );
}
