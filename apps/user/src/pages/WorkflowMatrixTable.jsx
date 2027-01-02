import { Fragment } from 'react';
import { Icon } from '../icons';

const two = (n) => String(n).padStart(2, '0');

// Bảng ma trận các bước của luồng (Mẫu 03). Dữ liệu và thao tác do màn Cấu hình luồng truyền vào.
export default function WorkflowMatrixTable({ rows, openId, drag, over, stepCount, dragRow, start, end, place, toggle, who, state }) {
  return (
    <div className="table-scroll">
      <table className="list-table flow-table">
        <thead>
          <tr>
            <th className="col-no mid">#</th>
            <th className="col-step">Bước và giai đoạn</th>
            <th className="col-role">Vai trò</th>
            <th className="col-people">Người phụ trách</th>
            <th className="col-unit">Khối, Phòng ban</th>
            <th className="col-sla mid">SLA</th>
            <th className="col-rule">Cơ chế / Điều kiện</th>
            <th className="col-state mid">Trạng thái</th>
            <th className="col-act mid">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Fragment key={r.id}>
              <tr id={`flow-row-${r.id}`} className={`${r.missing ? 'missing' : ''} ${r.skip ? 'skipped' : ''} ${drag && over === r.index ? 'over' : ''}`} {...dragRow(r)}>
                <td className="mid">{r.no === null ? '-' : two(r.no)}</td>
                <td><b>{r.name}</b><div><span className={`badge ${r.stage[1]}`}>{r.stage[0]}</span></div></td>
                <td>{r.role}</td>
                <td className="flow-who" colSpan="2">{who(r)}</td>
                <td className="mid">{r.sla || <span className="muted">-</span>}</td>
                <td>{r.rules.length ? r.rules.map((t) => <div key={t}>{t}</div>) : <span className="muted">-</span>}</td>
                <td className="mid">
                  {state(r)}
                </td>
                <td className="mid">
                  {r.fixed ? <span className="muted">-</span> : (
                    <span className="actions">
                      {r.index !== undefined && (
                        <>
                          <span className="handle" draggable onDragStart={start({ from: r.index })} onDragEnd={end} title="Kéo để đổi thứ tự"><Icon name="sort" size={16} /></span>
                          <button type="button" className="outline icon" disabled={r.index === 0} data-why="Bước đã ở đầu danh sách." onClick={() => place({ from: r.index }, r.index - 1)} aria-label="Chuyển lên" title="Chuyển lên"><Icon name="up" size={16} /></button>
                          <button type="button" className="outline icon" disabled={r.index === stepCount - 1} data-why="Bước đã ở cuối danh sách." onClick={() => place({ from: r.index }, r.index + 2)} aria-label="Chuyển xuống" title="Chuyển xuống"><Icon name="down" size={16} /></button>
                        </>
                      )}
                      <button type="button" className="outline" disabled={r.locked} data-why="Chọn người ở mẫu mặc định." aria-expanded={openId === r.id} onClick={() => toggle(r.id)}>{openId === r.id ? 'Thu gọn' : r.editLabel || 'Sửa'}</button>
                      {r.remove && <button type="button" className="outline icon" onClick={r.remove} aria-label="Xóa bước" title="Xóa bước"><Icon name="trash" size={16} /></button>}
                    </span>
                  )}
                </td>
              </tr>
              {openId === r.id && r.form && !r.locked && (
                <tr className="flow-edit"><td colSpan="9">{r.form()}</td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
