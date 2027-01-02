// Bảng lập ngân sách theo bản demo: nhóm Main Item, cột cố định bên trái, dòng tổng, sửa ngay trong ô.
import { Fragment, useState } from 'react';
import { Icon } from '../../icons';
import { notify } from '../../notify';
import { dateTime } from '../../review';
import { columnsOf, figures, groupOf, itemAmount, keyOf, nameCounts, oddities, roman, PASTE, TEXT_COLS } from './columns';
import { parseNumber, pasteGrid } from './sheet';

const has = (v) => v !== null && v !== undefined && v !== '';

// Ô số: đang không gõ thì hiện theo đơn vị đã chọn, gõ theo đơn vị đó, lưu bằng VND.
export function Num({ value, unit, disabled, label, missing, col, row, title, onChange }) {
  const [text, setText] = useState(null);
  const [start, setStart] = useState('');
  const focus = () => {
    const raw = has(value) ? String(Number(value) / unit.size).replace('.', ',') : '';
    setStart(raw);
    setText(raw);
  };
  const blur = () => {
    if (text !== start) {
      const n = parseNumber(text, unit.size);
      if (n !== undefined) onChange(n);
      else notify(`Không đọc được số "${text}". Ô giữ số cũ.`);
    }
    setText(null);
  };
  return (
    <input type="text" inputMode="decimal" aria-label={label} title={title} className={missing ? 'need' : ''} disabled={disabled} data-col={col} data-row={row}
      value={text ?? (has(value) ? unit.show(value) : '')} onFocus={focus} onBlur={blur} onChange={(e) => setText(e.target.value)} />
  );
}

// Nhiều lượt nối tiếp, mỗi lượt có tên và giờ; chỉ xóa được của mình.
export function Thread({ list, legacy, userId, canAdd, label, onAdd, onRemove }) {
  const [text, setText] = useState('');
  const send = async () => { if (text.trim() && await onAdd(text.trim())) setText(''); };
  return (
    <>
      {legacy && <div className="cmt">{legacy}</div>}
      {list.map((c) => (
        <div className="cmt" key={c.id}>
          <b>{c.by}</b><small>{dateTime(c.at)}</small>
          {c.byId === userId && canAdd && <button type="button" onClick={() => onRemove(c.id)}>Xóa</button>}
          <p>{c.text}</p>
        </div>
      ))}
      {canAdd && (
        <textarea className="say" aria-label={label} placeholder="Viết bình luận" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} onBlur={() => void send()} />
      )}
    </>
  );
}

const Chevron = ({ open }) => <span aria-hidden="true" className={open ? 'chev open' : 'chev'} />;

export default function ForecastSheet({
  lines, all, tab, year, lastMonth, columns, formulas, editable, role, userId, canComment, required, unit, order, files, bigPct,
  picked, onPick, current, searching, onHistory, onLine, onLines, onRemove, onComment, onFix, onPanel, onFiles, divisionName, empty,
}) {
  const [closed, setClosed] = useState(() => new Set());
  const [opened, setOpened] = useState(() => new Set());
  const { cols, bands } = columnsOf(columns, year, lastMonth);
  const inTab = all.filter((l) => l.expenseType === tab);
  const names = nameCounts(all);
  const items = order(inTab.map(groupOf));
  const shownOf = (item) => lines.filter((l) => groupOf(l) === item);
  // Thứ tự dòng đang hiện, dùng khi dán một vùng ô từ Excel.
  const rows = items.flatMap((item) => (!searching && closed.has(item) ? [] : shownOf(item)));
  const pasteCols = cols.filter((c) => c.paste).map((c) => c.paste);
  const toggle = (set, change, key) => { const next = new Set(set); if (!next.delete(key)) next.add(key); change(next); };

  const paste = (event) => {
    const { col, row } = event.target.dataset;
    const grid = pasteGrid(event.clipboardData.getData('text'));
    if (!editable || !col || !grid) return;
    event.preventDefault();
    const patches = new Map();
    let bad = 0;
    grid.forEach((cells, r) => {
      const line = rows[Number(row) + r];
      if (!line) return;
      let next = line;
      cells.forEach((raw, c) => {
        const name = pasteCols[pasteCols.indexOf(col) + c];
        if (!name) return;
        const value = TEXT_COLS.includes(name) ? raw.trim() : parseNumber(raw, unit.size);
        if (value === undefined) bad += 1;
        if (value !== undefined) next = { ...next, ...PASTE[name](next, value) };
      });
      patches.set(keyOf(line), next);
    });
    event.target.blur();
    onLines(patches);
    if (bad) notify(`${bad} ô không đọc được số nên giữ số cũ.`);
  };

  const total = (col, list) => {
    if (col.type === 'text' || col.type === 'comment' || col.type === 'info') return <td key={col.id} />;
    const sum = (pick) => list.reduce((s, l) => s + (pick(figures(l), l) || 0), 0);
    if (col.type === 'pct') {
      const budget = sum((f) => f.budget);
      return <td key={col.id} className="n">{budget > 0 ? `${Math.round((sum((f) => f.total) / budget) * 100)}%` : '-'}</td>;
    }
    return <td key={col.id} className="n">{unit.show(sum(col.get))}</td>;
  };
  const totalRow = (label, list, className = 'group') => (
    <tr className={className}>
      <td className="s c-no" />
      <td className="s c-name">{label}</td>
      <td className="s c-code" />
      {cols.map((c) => total(c, list))}
    </tr>
  );

  const cell = (col, l, row) => {
    const f = figures(l);
    const label = `${col.title} ${l.costCode}`;
    const moved = col.changes && l.changed?.includes(col.changes);
    const mark = moved ? (role === 'approver' && l.editedById === userId ? ' mine' : ' resent') : '';
    const value = col.get(f, l);
    // Số cũ của ô đã đổi, bấm để xem lịch sử của dòng.
    const old = moved ? l.was?.[col.changes] : undefined;
    const before = old === undefined ? null : (
      <button type="button" className="was" title={l.editedBy ? `Sửa bởi ${l.editedBy}` : undefined} onClick={() => onHistory(l)}>
        {`Trước: ${col.changes === 'amount' ? unit.show(old) : old || '-'}`}
      </button>
    );

    if (col.band === 'khoi') {
      if (col.type === 'comment') return <td key={col.id} className="t lock"><Thread list={l.threads?.khoi || []} legacy={l.sheet?.khoiComment} userId={userId} canAdd={false} /></td>;
      return col.type === 'text' ? <td key={col.id} className="t lock">{value}</td> : <td key={col.id} className="n lock">{unit.show(value)}</td>;
    }
    if (col.type === 'info') return <td key={col.id}>{value}</td>;
    if (col.type === 'pct') return <td key={col.id} className="n">{f.budget > 0 ? `${Math.round((f.total / f.budget) * 100)}%` : '-'}</td>;
    if (col.type === 'num') return <td key={col.id} className="n">{unit.show(value)}</td>;
    if (col.type === 'comment') {
      return (
        <td key={col.id} className="t">
          <Thread list={l.threads?.fad || []} legacy={l.comment} userId={userId} canAdd={canComment && !l.added} label={`Bình luận ${l.costCode}`}
            onAdd={(text) => onComment('POST', l, { field: 'fad', text })} onRemove={(commentId) => onComment('DELETE', l, { field: 'fad', commentId })} />
        </td>
      );
    }
    if (col.type === 'text') {
      const field = col.id === 'basis' ? 'basis' : 'factors';
      const blank = !String(value || '').trim();
      const missing = blank && ((l.amount > 0 && required.includes(field)) || (col.id === 'ff' && l.needsNote));
      const area = (
        <textarea aria-label={label} maxLength={2000} className={missing ? 'need' : ''} value={value || ''} disabled={!editable} data-col={col.paste} data-row={row}
          onChange={(e) => onLine(keyOf(l), PASTE[col.paste](l, e.target.value))} />
      );
      if (col.id !== 'ff') return <td key={col.id} className="t">{area}</td>;
      const list = files.get(l.costCode) || [];
      return (
        <td key={col.id} className={`t${mark}`}>
          <div className="fcell">
            {area}
            <button type="button" className={list.length ? 'pin has' : 'pin'} aria-label={`Chứng từ ${l.costCode}`} title={list.length ? list.map((x) => x.name).join('\n') : 'Đính kèm chứng từ'}
              onClick={() => onPanel('evidence', l)}><Icon name="clip" size={16} />{list.length || '+'}</button>
          </div>
          {before}
        </td>
      );
    }
    const split = l.sheet?.items?.length;
    const typed = (col.id === 'f27' && !split && has(l.override)) || (/^o\d$/.test(col.id) && has(l.sheet?.outlook?.[Number(col.id[1]) - 1]));
    const big = col.id === 'f27' && (f.total > 0 ? Math.abs((f.amount - f.total) / f.total) * 100 > bigPct : f.amount > 0);
    return (
      <td key={col.id} className={`n${big ? ' big' : ''}${typed ? ' typed' : ''}${mark}`}>
        <Num col={col.paste} row={row} label={label} unit={unit} value={value} disabled={!editable || (col.id === 'f27' && Boolean(split))}
          title={typed ? 'Số nhập tay. Xóa trắng ô để quay về công thức.' : split && col.id === 'f27' ? 'Bằng tổng các dòng chi tiết.' : formulas[col.id]}
          onChange={(v) => onLine(keyOf(l), PASTE[col.paste](l, v))} />
        {before}
      </td>
    );
  };

  const selected = all.filter((l) => picked.has(keyOf(l)));

  return (
    <div className="budget-wrap" onPaste={paste}>
      <table className="budget-table">
        <thead>
          <tr>
            <th rowSpan={2} className="s c-no">No.</th>
            <th rowSpan={2} className="s c-name">Expenses</th>
            <th rowSpan={2} className="s c-code">L8 Code</th>
            {bands.map((b) => <th key={b.id} colSpan={b.span} className={`g-${b.id}`}>{b.title}</th>)}
          </tr>
          <tr>
            {cols.map((c) => (
              <th key={c.id} className={`g-${c.band}`}>
                {c.title}
                {formulas[c.id] && <button type="button" className="fx" title="Bấm để đổi tỷ lệ" onClick={() => onPanel('settings')}>{formulas[c.id]}</button>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => {
            const shown = shownOf(item);
            if (!shown.length) return null;
            const own = inTab.filter((l) => groupOf(l) === item);
            const isOpen = searching || !closed.has(item);
            return (
              <Fragment key={item}>
                <tr className="group">
                  <td className="s c-no">{roman(i + 1)}</td>
                  <td className="s c-name">
                    <button type="button" className="fold" aria-expanded={isOpen} aria-label="Thu gọn hoặc mở nhóm" onClick={() => toggle(closed, setClosed, item)}><Chevron open={isOpen} /></button>
                    {`${item} (${own.length})`}
                  </td>
                  <td className="s c-code" />
                  {cols.map((c) => total(c, own))}
                </tr>
                {isOpen && shown.map((l, n) => {
                  const key = keyOf(l);
                  const row = rows.indexOf(l);
                  const split = l.sheet?.items?.length;
                  const fix = l.sheet?.fix;
                  return (
                    <Fragment key={key}>
                      <tr data-code={key} className={[fix && !fix.done && 'redo', current === key && 'sel', picked.has(key) && 'picked'].filter(Boolean).join(' ')}
                        onClick={(e) => { if (e.ctrlKey || e.metaKey) onPick(key, !picked.has(key)); }}
                        onDragOver={(e) => { if (editable) e.preventDefault(); }}
                        onDrop={(e) => { if (editable && e.dataTransfer.files.length) { e.preventDefault(); onFiles([l.costCode], [...e.dataTransfer.files]); } }}>
                        <td className="s c-no">
                          <input type="checkbox" aria-label={`Chọn dòng ${l.costCode}`} checked={picked.has(key)} onChange={(e) => onPick(key, e.target.checked)} /> {n + 1}
                        </td>
                        <td className="s c-name">
                          {editable && <button type="button" className="outline row-act right" onClick={() => onRemove(l)}>Bỏ dòng</button>}
                          {l.name || l.costCode}
                          {split ? (
                            <>
                              <button type="button" className="mini" aria-expanded={opened.has(key)} onClick={() => toggle(opened, setOpened, key)}><Chevron open={opened.has(key)} />{`${split} dòng`}</button>
                              <button type="button" className="mini" onClick={() => onPanel('items', l)}>Chi tiết</button>
                            </>
                          ) : editable && <button type="button" className="mini row-act" onClick={() => onPanel('items', l)}>+ Tách chi tiết</button>}
                          <button type="button" className="mini row-act" onClick={() => onPanel('calc', l)}>Cách tính</button>
                          {!l.added && <button type="button" className="mini row-act" onClick={() => onHistory(l)}>Lịch sử</button>}
                          {oddities(l, names).map((why) => <span key={why} className="odd">{why}</span>)}
                          {l.warnings?.length > 0 && <button type="button" className="mini warn" title="Cần kiểm tra số ước" aria-label={`Cảnh báo ${l.costCode}`} onClick={() => onPanel('calc', l)}><Icon name="alert" size={16} /></button>}
                          {role === 'approver' && !l.added && <button type="button" className={fix ? 'mini bad' : 'mini row-act'} onClick={() => onFix(l, fix ? 'clear' : 'flag')}>{fix ? (fix.done ? 'Đã sửa, gỡ dấu' : 'Cần sửa, gỡ dấu') : 'Cần sửa'}</button>}
                          {role === 'preparer' && fix && (
                            <label className="done"><input type="checkbox" checked={Boolean(fix.done)} disabled={Boolean(fix.done)} onChange={() => onFix(l, 'done')} /> {fix.done ? 'Đã sửa' : 'Cần sửa'}</label>
                          )}
                        </td>
                        <td className="s c-code">{l.costCode}</td>
                        {cols.map((c) => cell(c, l, row))}
                      </tr>
                      {split && opened.has(key) ? l.sheet.items.map((x, at) => (
                        <tr className="sub" key={at}>
                          <td className="s c-no" />
                          <td className="s c-name">{`· ${x.name}`}</td>
                          <td className="s c-code" />
                          {cols.map((c) => {
                            if (c.id === 'f27') return <td key={c.id} className="n">{unit.show(itemAmount(x))}</td>;
                            if (c.id === 'ff') return <td key={c.id} className="t">{has(x.quantity) && has(x.price) ? `${Number(x.quantity).toLocaleString('vi-VN')} × ${unit.show(x.price)} ` : ''}{x.note}</td>;
                            return <td key={c.id} />;
                          })}
                        </tr>
                      )) : null}
                    </Fragment>
                  );
                })}
              </Fragment>
            );
          })}
          {!lines.length && (
            <tr>
              <td className="s c-no" />
              <td className="s c-name">{inTab.length ? 'Không có mã khớp ở tab này.' : empty}</td>
              <td className="s c-code" />
              <td colSpan={cols.length} />
            </tr>
          )}
          {totalRow(`Tổng tab ${tab}`, inTab)}
          {totalRow(`TỔNG CỘNG ${divisionName} (BAU + NEW)`, all)}
        </tbody>
        {selected.length > 0 && <tfoot>{totalRow(`Tổng ${selected.length} dòng đang chọn`, selected, 'sum')}</tfoot>}
      </table>
    </div>
  );
}
