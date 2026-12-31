// Màn đối chiếu 3 chiều và ra quyết định (QT-03 mục 9).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { dateTime } from '../review';
import { Alerts, Skeleton } from '../ui';
import { Cell } from './review/CompareModal';

const KIND = {
  CONFLICT: ['TU_CHOI', 'Xung đột'],
  AGREED: ['DAT', 'Đã thống nhất'],
  FINANCE: ['NEW', 'Chỉ Tài chính sửa'],
  LEGAL: ['NEW', 'Chỉ Pháp chế sửa'],
};
const SIDES = [['finance', 'Tài chính'], ['legal', 'Pháp chế']];
const VIEWS = [['clause', 'Theo điều khoản'], ['part', 'Theo bộ phận'], ['round', 'Theo vòng']];
const FILTERS = {
  all: ['Tất cả đoạn khác biệt', () => true],
  money: ['Đổi số tiền, tỷ lệ, thời hạn', (i) => i.money],
  conflict: ['Xung đột', (i) => i.kind === 'CONFLICT'],
};
const TOPICS = ['Giá trị và thanh toán', 'Tiến độ và nghiệm thu', 'Phạt vi phạm', 'Chấm dứt', 'Khác'];

const KindBadge = ({ item }) => <span className={`badge ${KIND[item.kind][0]}`}>{KIND[item.kind][1]}</span>;

// text: null là bên này không đổi, '' là xóa đoạn.
function Version({ item, side, label }) {
  const text = item[side];
  const parts = item[`${side}Parts`];
  let body;
  if (text === null) body = <span className="muted">{item.base ? 'Không đổi' : 'Không thêm'}</span>;
  else if (text === '') body = <del>{item.base}</del>;
  else if (parts) {
    body = parts.map((p, i) => {
      if (p.type === 'same') return <span key={i}>{p.value}</span>;
      return p.type === 'ins' ? <ins key={i}>{p.value}</ins> : <del key={i}>{p.value}</del>;
    });
  } else body = <>{item.base && <del>{item.base}</del>}{item.base && ' '}<ins>{text}</ins></>;
  return (
    <div className={`diff-cell ${text === null ? '' : 'changed'}`}>
      <small>{label}</small>
      {body}
    </div>
  );
}

function ByClause({ data, filter, onFilter }) {
  const shown = data.items.filter(FILTERS[filter][1]);
  return (
    <>
      <div className="row">
        <label>Hiển thị
          <select value={filter} onChange={(e) => onFilter(e.target.value)}>
            {Object.entries(FILTERS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      {!shown.length && <p className="muted">Không có đoạn khác biệt nào.</p>}
      {TOPICS.map((topic) => {
        const list = shown.filter((i) => i.topic === topic);
        return list.length > 0 && (
          <section key={topic} className="card">
            <h3>{topic}</h3>
            {list.map((item, n) => (
              <div key={n} className="cmp3-item">
                <p><KindBadge item={item} /> <span className="muted">{item.clause}</span></p>
                <div className="diff-grid cmp3">
                  <div className="diff-cell"><small>Bản gốc</small>{item.base || <span className="muted">Đoạn mới thêm</span>}</div>
                  {SIDES.map(([side, label]) => (data[side]
                    ? <Version key={side} item={item} side={side} label={label} />
                    : <div key={side} className="diff-cell empty"><small>{label}</small><span className="muted">Chưa có bản góp ý</span></div>))}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}

function ByPart({ data }) {
  return (
    <div className="grid-2">
      {SIDES.map(([side, label]) => {
        const list = data.items.filter((i) => i[side] !== null);
        return (
          <section key={side} className="card">
            <h3>{label}</h3>
            {!data[side] && <p className="muted">Chưa có bản góp ý</p>}
            {data[side] && <p className="muted">{`${list.length} đoạn thay đổi`}</p>}
            {list.map((item, n) => (
              <div key={n} className="cmp3-item diff-grid cmp1">
                <p><KindBadge item={item} /> <span className="muted">{item.clause}</span></p>
                <Version item={item} side={side} label={item.topic} />
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function ByRound({ rounds }) {
  if (!rounds.length) return <p className="card muted">Người đề xuất chưa nộp bản mới nên chưa có thay đổi giữa các vòng.</p>;
  return [...rounds].reverse().map((r, n) => (
    <details key={r.to.id} className="card" open={n === 0}>
      <summary>{`Vòng ${r.from.round} → vòng ${r.to.round}: ${r.total} đoạn thay đổi`}</summary>
      {r.flags.length > 0 && <p><b>Cần chú ý:</b> {r.flags.map((f) => <span key={f} className="badge PENDING">{f}</span>)}</p>}
      <div className="diff-grid">
        <b>{r.from.label}</b>
        <b>{r.to.label}</b>
        {r.rows.map((row, i) => [
          <Cell key={`a${i}`} row={row} side="before" />,
          <Cell key={`b${i}`} row={row} side="after" />,
        ])}
      </div>
    </details>
  ));
}

export default function ReviewCompare() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [view, setView] = useState('clause');
  const [filter, setFilter] = useState('all');
  useEffect(() => {
    let live = true;
    setData(null);
    setError('');
    api(`/review/cases/${id}/compare3`)
      .then((r) => { if (live) setData(r); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [id]);

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const show = (next) => { setView('clause'); setFilter(next); };
  const last = data.rounds[data.rounds.length - 1];
  const lastMoney = last ? last.rows.filter((r) => r.money).length : 0;
  const bothSides = data.finance && data.legal;

  return (
    <>
      <nav className="crumbs" aria-label="Đường dẫn">
        <Link to={`/review/cases/${id}`}>{`Chi tiết hồ sơ ${data.code}`}</Link><span aria-hidden="true">/</span><span>Đối chiếu</span>
      </nav>
      <div className="page-head">
        <div>
          <h2>{`${data.code} - ${data.title}`}</h2>
          <small className="muted">So chữ trong thân văn bản; không so định dạng, đầu trang và chân trang.</small>
        </div>
      </div>
      {data.reason && <p className="alert warn">{data.reason}</p>}
      {data.mixedRounds && <p className="alert warn">Hai bản góp ý dựa trên hai vòng khác nhau, một số khác biệt có thể do người đề xuất sửa.</p>}

      <div className="grid-3">
        <section className="card kpi">
          <h3>Tiền và ngân sách</h3>
          <h2>{data.counts.MONEY}</h2>
          <small>Đoạn đổi số tiền, tỷ lệ hoặc thời hạn so với bản gốc</small>
          {last && <small>{`So với vòng trước: ${lastMoney} đoạn đổi số`}</small>}
          {data.flags.length > 0 && <p>{data.flags.map((f) => <span key={f} className="badge PENDING">{f}</span>)}</p>}
          {data.counts.MONEY > 0 && <button type="button" className="link-btn" onClick={() => show('money')}>Xem đoạn liên quan</button>}
        </section>
        <section className="card kpi">
          <h3>Xung đột Tài chính - Pháp chế</h3>
          <h2 className={data.counts.CONFLICT ? 'bad' : ''}>{bothSides ? data.counts.CONFLICT : '-'}</h2>
          <small>{bothSides ? 'Cùng một đoạn, hai bên sửa khác nhau' : 'Cần bản góp ý của cả hai bên'}</small>
          {bothSides && <small>{`Đã thống nhất: ${data.counts.AGREED}`}</small>}
          {data.counts.CONFLICT > 0 && <button type="button" className="link-btn" onClick={() => show('conflict')}>Xem đoạn liên quan</button>}
        </section>
        <section className="card kpi">
          <h3>Góp ý còn mở</h3>
          <h2>{data.threads.length}</h2>
          {data.threads.slice(0, 5).map((t) => (
            <p key={t.id}>
              <b>{t.authorName || '-'}</b>: {t.body.length > 120 ? `${t.body.slice(0, 120)}...` : t.body}
              <small>{dateTime(t.createdAt)}{t.mentionNames ? ` · @${t.mentionNames.join(', @')}` : ''}</small>
              {t.replies > 0 && <small>{`Số trả lời: ${t.replies}`}</small>}
            </p>
          ))}
          <Link to={`/review/cases/${id}`}>Trả lời tại hồ sơ</Link>
        </section>
      </div>

      <p className="muted">
        {[['Bản gốc', data.base], ...SIDES.map(([side, label]) => [label, data[side]])]
          .map(([label, file]) => <span key={label} className="cmp3-file"><b>{label}</b>: {file ? file.label : '-'}</span>)}
      </p>
      <div className="tabs">
        {VIEWS.map(([key, label]) => (
          <button type="button" key={key} className={view === key ? 'on' : ''} aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>
        ))}
      </div>
      {data.total > data.items.length && <p className="muted">{`Hiện ${data.items.length} trong ${data.total} đoạn thay đổi. Mở hồ sơ để xem đủ.`}</p>}
      {view === 'clause' && <ByClause data={data} filter={filter} onFilter={setFilter} />}
      {view === 'part' && <ByPart data={data} />}
      {view === 'round' && <ByRound rounds={data.rounds} />}
    </>
  );
}
