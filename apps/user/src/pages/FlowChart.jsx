// Xem luồng phê duyệt dạng sơ đồ: một luồng có rẽ nhánh, và đường đi riêng của từng khoảng số tiền.
import { Icon } from '../icons';

const two = (n) => String(n).padStart(2, '0');
const PEOPLE = 2;

// Tóm tắt người phụ trách của một bước, gộp mọi Phòng ban.
function People({ row }) {
  const groups = row.groups || [];
  const names = [...new Set(groups.flatMap((g) => g.names))];
  const short = groups.filter((g) => g.warn).flatMap((g) => g.divisions);
  const note = groups.find((g) => g.note)?.note;
  return (
    <>
      {names.length > 0 && <span className="fc-people">{names.slice(0, PEOPLE).join(', ')}</span>}
      {names.length > PEOPLE && <small>{`và ${names.length - PEOPLE} người khác`}</small>}
      {!names.length && note && <small>{note}</small>}
      {groups.some((g) => g.warn) && <small className="neg">{short.length ? `Chưa có người: ${short.length} Phòng ban` : 'Chưa có người'}</small>}
    </>
  );
}

function Node({ row, open, onSelect }) {
  const inside = (
    <>
      <span className="fc-title">{row.no !== null && <i>{two(row.no)}</i>}<b>{row.name}</b></span>
      <span className="fc-role">{row.role}</span>
      <People row={row} />
      {row.sla && <small>{row.sla}</small>}
      {row.back && <small>{row.back}</small>}
      {row.external && <small>Cho ký ngoài hệ thống</small>}
    </>
  );
  const className = `fc-node k-${row.kind || 'l'} ${row.missing ? 'missing' : ''} ${row.skip ? 'skipped' : ''} ${open ? 'open' : ''}`;
  if (row.fixed) return <div className={className} id={`flow-row-${row.id}`}>{inside}</div>;
  return <button type="button" className={className} id={`flow-row-${row.id}`} aria-expanded={open} onClick={() => onSelect(row.id)}>{inside}</button>;
}

// Bước có điều kiện: ô hỏi, nhánh Có đi qua bước, nhánh Không đi vòng.
function Stop({ row, openId, onSelect }) {
  if (!row.when?.length) return <Node row={row} open={openId === row.id} onSelect={onSelect} />;
  return (
    <div className="fc-branch">
      <div className="fc-ask"><b>Có thỏa điều kiện?</b>{row.when.map((t) => <span key={t}>{t}</span>)}</div>
      <div className="fc-way yes"><em>Có</em><Node row={row} open={openId === row.id} onSelect={onSelect} /></div>
      <div className="fc-way no"><em>Không</em><div className="fc-pass">Bỏ qua bước, đi tiếp</div></div>
    </div>
  );
}

export default function FlowChart({ rows, lanes, openId, onSelect, children }) {
  // Các bước rà soát song song đứng chung một cột.
  const columns = [];
  for (const row of rows) {
    const last = columns[columns.length - 1];
    if (row.parallel && last?.[0].parallel) last.push(row);
    else columns.push([row]);
  }
  return (
    <div className="fc-wrap">
      <ol className="fc">
        {columns.map((column) => (
          <li key={column[0].id}>
            {column.length > 1 && <small className="muted">Chạy song song</small>}
            {column.map((row) => <Stop key={row.id} row={row} openId={openId} onSelect={onSelect} />)}
          </li>
        ))}
      </ol>
      {children}
      {lanes && (
        <>
          <h4>Đường đi theo số tiền (VND)</h4>
          {lanes.length === 1 && <p className="muted">Chưa có bước nào đặt ngưỡng tiền, mọi giá trị đi cùng một đường. Đặt ngưỡng trong phần Sửa của bước.</p>}
          {lanes.length > 1 && lanes.map((lane) => {
            const path = rows.filter((r) => !r.step || lane.ids.has(r.id));
            return (
              <div className="fc-lane" key={lane.label}>
                <div className="fc-range">
                  <b>{lane.label}</b>
                  <small>{`${lane.ids.size} bước duyệt`}</small>
                  <small>{`${lane.days} ngày làm việc`}</small>
                  {lane.lacksApprove && <small className="neg">Thiếu bước Phê duyệt</small>}
                </div>
                <ol>
                  {path.map((r) => (
                    <li key={r.id} className={`${r.byAmount ? 'by-amount' : ''} ${r.missing ? 'missing' : ''}`}>
                      {r.missing && <Icon name="alert" size={13} />}
                      {r.no !== null && <i>{two(r.no)}</i>}
                      <span>{r.name}</span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
          {lanes.length > 1 && <p className="muted">Ô viền đậm là bước chỉ có ở một số khoảng tiền.</p>}
        </>
      )}
    </div>
  );
}
