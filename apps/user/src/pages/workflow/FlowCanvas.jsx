// Sơ đồ node của luồng duyệt: đi từ trái sang phải, rẽ nhánh theo điều kiện của bước.
import { money } from '../../api';
import { Icon } from '../../icons';
import { Duty } from '../../status';

const has = (v) => v !== null && v !== undefined;
export const conditionLabel = (s) => [
  has(s.minAmount) && `Giá trị > ${money(s.minAmount)}`,
  has(s.maxAmount) && `Giá trị <= ${money(s.maxAmount)}`,
  s.onlyNew && 'Có dòng NEW',
  s.consultGroup && `Có mã nhóm ${s.consultGroup}`,
].filter(Boolean).join(', ');

// Hai bước liền nhau "trên X" và "từ X trở xuống" vẽ thành hai nhánh Yes/No của một điều kiện.
export function segments(steps) {
  const out = [];
  for (let i = 0; i < steps.length; i += 1) {
    const a = steps[i];
    const b = steps[i + 1];
    const pair = b && has(a.minAmount) && !has(a.maxAmount) && has(b.maxAmount) && !has(b.minAmount) && b.maxAmount === a.minAmount;
    if (pair) {
      out.push({ at: i, size: 2, label: `Giá trị > ${money(a.minAmount)}?`, yes: i, no: i + 1 });
      i += 1;
    } else if (conditionLabel(a)) out.push({ at: i, size: 1, label: `${conditionLabel(a)}?`, yes: i, no: null });
    else out.push({ at: i, size: 1, yes: i });
  }
  return out;
}

export const FAIL_LABEL = { BOTH: ['Trả lại', 'Từ chối'], RETURN: ['Trả lại'], REJECT: ['Từ chối'] };

function Node({ title, mark, people, warn, note, fails, selected, dimmed, tone = '', onClick, drag }) {
  return (
    <button type="button" className={`fc-node ${tone} ${selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`} onClick={onClick} {...drag}>
      <b>{mark}{title}</b>
      {people?.map((p) => <span key={p} className="fc-person"><i aria-hidden="true">{p.trim().split(/\s+/).pop().charAt(0).toUpperCase()}</i>{p}</span>)}
      {warn && <span className="fc-warn"><Icon name="alert" size={13} />{warn}</span>}
      {note && <small>{note}</small>}
      {fails && <span className="fc-fails">{fails.map((f) => <em key={f} className={f === 'Từ chối' ? 'reject' : 'back'}>{f}</em>)}</span>}
    </button>
  );
}

/*
 * steps: các bước ở giữa; start, end: {title, note, people}; nodeOf(step, i): thuộc tính của một node bước.
 * plus(index): nút "Thêm bước" tại vị trí index.
 */
export default function FlowCanvas({ steps, start, end, selected, onSelect, nodeOf, plus }) {
  const node = (i) => {
    const s = steps[i];
    return <Node {...nodeOf(s, i)} mark={<><span className="fc-no">{`${i + 1}.`}</span> <Duty kind={s.kind} /> </>} selected={selected === s.id} onClick={() => onSelect(s.id)} />;
  };
  return (
    <div className="fc-row">
      <Node {...start} tone="start" mark={<><Duty kind="L" /> </>} selected={selected === 'prepare'} onClick={() => onSelect('prepare')} />
      {segments(steps).map((g) => (
        <div className="fc-row" key={steps[g.at].id}>
          <div className="fc-link">{plus(g.at)}</div>
          {g.label ? (
            <>
              <div className="fc-diamond"><span>{g.label}</span></div>
              <div className="fc-lanes">
                <div className="fc-lane yes"><em>Yes</em>{node(g.yes)}</div>
                <div className="fc-lane no"><em>No</em>{g.no === null ? <span className="fc-bypass">Bỏ qua bước</span> : node(g.no)}</div>
              </div>
            </>
          ) : node(g.yes)}
        </div>
      ))}
      <div className="fc-link">{plus(steps.length)}</div>
      <Node {...end} tone="done" mark={<Icon name="check" size={14} />} selected={selected === 'approve'} onClick={() => onSelect('approve')} />
    </div>
  );
}
