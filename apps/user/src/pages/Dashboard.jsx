import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { CycleBadge } from '../status';
import { Modal, Skeleton } from '../ui';
import { Kpis, compact } from '../workspace';

// Ngưỡng cảnh báo tạm, chờ FAD xác nhận.
const WARN_PERCENT = 90;
const NO_GROUP = 'Chưa xếp Khối';

function groupBy(rows, key) {
  const groups = new Map();
  rows.forEach((r) => {
    const g = groups.get(r[key]) || { name: r[key], budget: 0, reserved: 0, actual: 0, remaining: 0 };
    ['budget', 'reserved', 'actual', 'remaining'].forEach((k) => { g[k] += r[k]; });
    groups.set(r[key], g);
  });
  return [...groups.values()].sort((a, b) => b.budget - a.budget);
}

const percent = (value, total) => (total > 0 ? Math.round((value / total) * 100) : 0);

function Donut({ total }) {
  const used = total.actual + total.reserved;
  const base = Math.max(total.budget, used);
  const parts = [
    ['Thực chi', total.actual, 'actual'],
    ['Tạm giữ', total.reserved, 'reserved'],
    ['Còn lại', Math.max(total.remaining, 0), 'remaining'],
  ];
  const radius = 62;
  const length = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" role="img" aria-label={`Đã dùng ${percent(used, total.budget)}% dự toán`}>
        <g transform="rotate(-90 80 80)">
          {parts.map(([name, value, key]) => {
            const size = base > 0 ? (value / base) * length : 0;
            const arc = (
              <circle key={key} className={`arc ${key}`} cx="80" cy="80" r={radius} strokeDasharray={`${Math.max(size - 2, 0)} ${length}`} strokeDashoffset={-offset}>
                <title>{`${name}: ${money(value)} VND`}</title>
              </circle>
            );
            offset += size;
            return arc;
          })}
        </g>
        <text x="80" y="82" className="big">{percent(used, total.budget)}%</text>
        <text x="80" y="102" className="small">đã dùng</text>
      </svg>
      <ul className="legend">
        {parts.map(([name, value, key]) => (
          <li key={key}><i className={key} />{name}<b>{compact(value)}</b></li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ items, onPick }) {
  const max = Math.max(...items.map((g) => Math.max(g.budget, g.actual + g.reserved)), 1);
  return (
    <div>
      {items.map((g) => {
        const used = percent(g.actual + g.reserved, g.budget);
        const tip = `${g.name} - Dự toán ${money(g.budget)}, thực chi ${money(g.actual)}, tạm giữ ${money(g.reserved)}, còn lại ${money(g.remaining)} VND`;
        return (
          <div className="bar-row" key={g.name} title={tip}>
            <span>{onPick ? <button type="button" className="link-btn" onClick={() => onPick(g.name)}>{g.name}</button> : g.name}</span>
            <div className="track">
              <div className="total" style={{ width: `${(g.budget / max) * 100}%` }} />
              <div className="stack">
                <i className="actual" style={{ width: `${(g.actual / max) * 100}%` }} />
                <i className="reserved" style={{ width: `${(g.reserved / max) * 100}%` }} />
              </div>
            </div>
            <span className="bar-amount">{compact(g.budget)}</span>
            <small className={used >= WARN_PERCENT ? 'neg' : 'muted'}>{used >= WARN_PERCENT && <Icon name="alert" size={16} />}{used}%</small>
          </div>
        );
      })}
    </div>
  );
}

const Keys = () => <div className="keys"><i className="actual" />Thực chi<i className="reserved" />Tạm giữ<i className="remaining" />Dự toán</div>;

// Việc đang chờ người dùng: mỗi dòng một nút mở đúng hồ sơ.
function Queue({ tasks }) {
  const [all, setAll] = useState(false);
  if (!tasks) return null;
  return (
    <div className="card">
      <div className="title-row"><h3>Việc được giao cho bạn</h3><span className="count">{tasks.length}</span></div>
      {!tasks.length && <p className="muted">Không có việc đang chờ bạn.</p>}
      {(all ? tasks : tasks.slice(0, 5)).map((t) => {
        const step = t.steps?.find((s) => s.state === 'current');
        return (
          <div className="queue-row" key={t.key}>
            <div><b>{t.title}</b><small>{step ? `${t.type} · ${step.name}` : t.type}</small></div>
            <Link className="btn-link" to={t.to}>Xử lý</Link>
          </div>
        );
      })}
      {tasks.length > 5 && <button type="button" className="link-btn" onClick={() => setAll(!all)}>{all ? 'Thu bớt danh sách' : `Xem tất cả ${tasks.length} việc`}</button>}
    </div>
  );
}

function AmountTable({ head, items }) {
  return (
    <div className="table-scroll">
      <table>
        <thead><tr><th>{head}</th><th className="num">Dự toán</th><th className="num">Tạm giữ</th><th className="num">Thực chi</th><th className="num">Còn lại</th></tr></thead>
        <tbody>
          {items.map((g) => (
            <tr key={g.name}>
              <td className={head === 'L8_Code' ? 'l8' : ''}>{g.name}</td><td className="num">{money(g.budget)}</td><td className="num">{money(g.reserved)}</td>
              <td className="num">{money(g.actual)}</td><td className={`num ${g.remaining < 0 ? 'neg' : ''}`}>{money(g.remaining)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Chưa có ngân sách hiệu lực: chỉ ra các việc khởi tạo, ai có quyền thì bấm được ngay.
function StartSteps({ year }) {
  const { can } = useAuth();
  const cycle = (todo) => (year ? `/budget-cycles?year=${year}&do=${todo}` : '/budget-cycles');
  const steps = [
    [year ? `Nạp thực chi ${year - 1}` : 'Nạp thực chi năm trước', 'Số thực chi là cơ sở lập dự toán.', cycle('actuals'), can('budget_cycle.manage'), 'FAD'],
    ['Phân quyền L8_Code', 'Gán đơn vị chủ quản cho từng mã chi phí.', '/catalog', can('catalog.manage'), 'Quản trị danh mục'],
    [year ? `Phát hành kỳ ${year}` : 'Tạo và phát hành kỳ ngân sách', 'Phòng ban nhận phiếu để lập số.', cycle('publish'), can('budget_cycle.manage'), 'FAD'],
  ];
  return (
    <div className="card">
      <h3>Khởi tạo ngân sách</h3>
      <ol className="start-steps">
        {steps.map(([title, note, to, allowed, who], i) => (
          <li key={title}>
            <b aria-hidden="true">{i + 1}</b>
            <div><h4>{title}</h4><p className="muted">{note}</p></div>
            {allowed ? <Link className="link-btn" to={to}>Thực hiện</Link> : <small className="muted">{`Do ${who} thực hiện`}</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Dashboard({ tasks }) {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [year, setYear] = useState('');
  const [error, setError] = useState('');
  const [cycles, setCycles] = useState([]);
  const [groups, setGroups] = useState({});
  const [picked, setPicked] = useState(null);
  const close = useCallback(() => setPicked(null), []);

  useEffect(() => {
    api('/budget-control')
      .then(setData)
      .catch((e) => setError(e.message));
    // Khối và trạng thái kỳ là thông tin thêm: không tải được thì vẫn xem được số.
    api('/catalog').then((c) => setGroups(Object.fromEntries(c.divisions.map((d) => [d.code, d.groupName])))).catch(() => {});
    if (can('budget_plan.view', 'budget_cycle.manage')) api('/budget-cycles').then(setCycles).catch(() => {});
  }, []);

  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <Skeleton />;

  const years = [...new Set(data.rows.map((r) => r.year))].sort((a, b) => b - a);
  const current = Number(year) || years[0] || cycles[0]?.year;
  const rows = data.rows.filter((r) => r.year === current).map((r) => ({ ...r, group: groups[r.division] || NO_GROUP, project: r.projectCode || '(không dự án)' }));
  const total = rows.length ? groupBy(rows, 'year')[0] : { budget: 0, reserved: 0, actual: 0, remaining: 0 };
  const cycle = cycles.find((c) => c.year === current);
  const cards = [
    ['Dự toán', total.budget, false, 'ngân sách đang hiệu lực'],
    ['Tạm giữ', total.reserved, false, `${percent(total.reserved, total.budget)}% dự toán`],
    ['Thực chi', total.actual, false, `${percent(total.actual, total.budget)}% dự toán`],
    ['Còn lại', total.remaining, total.remaining < 0, `${percent(total.remaining, total.budget)}% dự toán`],
  ];

  return (
    <>
      <div className="page-head">
        <h2>Tổng quan ngân sách {current || ''}{cycle && <CycleBadge status={cycle.status} />}</h2>
        <div className="head-actions">
          {years.length > 0 && (
            <select aria-label="Năm" value={current} onChange={(e) => setYear(e.target.value)}>
              {years.map((y) => <option key={y} value={y}>Năm {y}</option>)}
            </select>
          )}
          {can('budget_plan.view') && <Link className="btn-link primary" to="/plans"><Icon name="plus" size={16} />Tạo dự toán</Link>}
          {can('budget_plan.import') && <Link className="btn-link" to="/import"><Icon name="upload" size={16} />Import Excel</Link>}
        </div>
      </div>
      {rows.length > 0 && <Kpis items={cards.map(([label, value, bad, note], i) => ({ label, value: compact(value), note, bad, title: `${money(value)} VND`, meter: i ? percent(value, total.budget) : undefined }))} />}

      <div className="overview-grid">
        <div>
          {!rows.length && <StartSteps year={cycle?.year || cycles[0]?.year} />}
          {rows.length > 0 && (
            <>
              <div className="card">
                <div className="title-row"><h3>Tiến độ theo Khối</h3><Keys /></div>
                <Bars items={groupBy(rows, 'group')} onPick={setPicked} />
                <p className="card-note">Bấm tên Khối để xem chi tiết L8_Code.</p>
              </div>
              <div className="card"><h3>Chi tiết theo Phòng ban (VND)</h3><AmountTable head="Phòng ban" items={groupBy(rows, 'division')} /></div>
            </>
          )}
        </div>
        <div>
          <Queue tasks={tasks} />
          {rows.length > 0 && <div className="card"><h3>Cơ cấu sử dụng</h3><Donut total={total} /></div>}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="grid-2">
          <div className="card"><div className="title-row"><h3>Theo BAU / NEW</h3><Keys /></div><Bars items={groupBy(rows, 'expenseType')} /></div>
          <div className="card"><div className="title-row"><h3>Theo dự án (L10)</h3><Keys /></div><Bars items={groupBy(rows, 'project')} /></div>
        </div>
      )}

      {picked && (
        <Modal title={`${picked} - theo L8_Code (VND)`} drawer wide onClose={close}>
          <AmountTable head="L8_Code" items={groupBy(rows.filter((r) => r.group === picked), 'costCode')} />
        </Modal>
      )}
    </>
  );
}
