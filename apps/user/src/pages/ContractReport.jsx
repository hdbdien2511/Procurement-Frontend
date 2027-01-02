// Theo dõi hợp đồng: chỉ tiêu, phân tích đa chiều, hạn, thanh toán, tuân thủ.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { Badge, STATUS_LABEL } from '../status';
import { Icon } from '../icons';
import { Alerts, DataTable, Modal, PageHead, Skeleton } from '../ui';
import AnnualReview, { DECISION } from './contracts/AnnualReview';
import ContractForm from './contracts/ContractForm';
import ContractImport from './contracts/ContractImport';
import { CorrectionTable } from './contracts/corrections';
import Statistics from './contracts/Statistics';
import { FORM, PARTY, REVIEWED } from './contracts/fields';
import { Kpis } from '../workspace';

const TABS = [['overview', 'Tổng quan'], ['list', 'Hợp đồng'], ['stats', 'Bảng thống kê'], ['payments', 'Thanh toán'], ['alerts', 'Cảnh báo'], ['renewal', 'Rà soát hàng năm'], ['corrections', 'Đính chính'], ['pipeline', 'Đang xử lý']];
const KIND = { HOP_DONG: 'Hợp đồng', PHU_LUC: 'Phụ lục' };
const STATE = { ACTIVE: ['ACTIVE', 'Hiệu lực'], CLOSED: ['CLOSED', 'Đã thanh lý'], TERMINATED: ['CANCELLED', 'Chấm dứt sớm'] };
const LEVEL = { bad: ['REJECTED', 'Xử lý ngay'], warn: ['PENDING', 'Theo dõi'], info: ['DRAFT', 'Thiếu dữ liệu'] };
const GROUP = { TERM: 'Thời hạn', PAY: 'Thanh toán', RULE: 'Tuân thủ', DATA: 'Dữ liệu' };
const PAY_KIND = { TAM_UNG: 'Tạm ứng', THANH_TOAN: 'Thanh toán', GIU_LAI: 'Giữ lại' };
const REVIEW = { NOT_YET: ['DRAFT', 'Chưa đến kỳ'], DUE: ['PENDING', 'Đến kỳ rà soát'], LATE: ['REJECTED', 'Quá hạn'], DONE: ['APPROVED', 'Đã rà soát'] };
const CARDS = [
  ['Sắp hết hạn 90 ngày', ['EXPIRING', 'NOTICE_DUE', 'NOTICE_PASSED']],
  ['Quá hiệu lực chưa thanh lý', ['EXPIRED_OPEN']],
  ['Bảo lãnh sắp hoặc đã hết hạn', ['GUARANTEE_EXPIRING', 'GUARANTEE_EXPIRED']],
  ['Thanh toán quá hạn', ['PAY_OVERDUE']],
  ['Trả khi chưa nghiệm thu, vượt giá trị', ['PAID_NO_ACCEPT', 'OVER_PAID', 'OVER_PLAN']],
  ['Tạm ứng cao', ['ADVANCE_HIGH']],
  ['Tự gia hạn cần rà soát', ['REVIEW_DUE', 'REVIEW_LATE']],
  ['Vấn đề tuân thủ', ['BACKDATED', 'SIGNED_BEFORE_REVIEW', 'NO_SOURCE', 'APPENDIX_OVER']],
  ['Chưa khai đủ dữ liệu', ['MISSING', 'CLAUSE_UNKNOWN']],
  ['Đính chính chờ duyệt', ['CORRECTION_PENDING']],
];

const day = (s) => (s ? s.split('-').reverse().join('/') : '-');
const year = (c) => c.signedDate?.slice(0, 4) || '-';
const quarter = (d) => (d ? `Quý ${Math.ceil(Number(d.slice(5, 7)) / 3)}/${d.slice(0, 4)}` : 'Chưa khai');
const DIMENSIONS = {
  division: ['Khối, Phòng ban', (c) => c.division || '-'],
  supplier: ['Nhà cung cấp', (c) => c.supplierName || '-'],
  kind: ['Loại', (c) => KIND[c.kind]],
  year: ['Năm ký', year],
  expiry: ['Quý hết hiệu lực', (c) => quarter(c.endDate)],
  owner: ['Người phụ trách', (c) => c.ownerName || 'Chưa phân công'],
  party: ['Loại đối tác', (c) => PARTY[c.partyType] || 'Chưa khai'],
  form: ['Hình thức', (c) => FORM[c.form] || 'Chưa khai'],
  l8: ['Mã L8', (c) => c.l8Codes.join(', ') || 'Chưa khai'],
  l10: ['Mã L10', (c) => c.l10Codes.join(', ') || 'Chưa khai'],
  reviewed: ['Rà soát', (c) => REVIEWED[c.reviewed]],
};

const total = (list, pick) => list.reduce((n, x) => n + (pick(x) || 0), 0);
// Không cộng gộp các loại tiền.
const byCurrency = (list, pick) => {
  const sums = {};
  list.forEach((c) => { sums[c.currency] = (sums[c.currency] || 0) + (pick(c) || 0); });
  return Object.entries(sums).filter(([, n]) => n).map(([code, n]) => `${money(n)} ${code}`).join(' · ') || '0';
};
const has = (c, codes) => c.flags.some((f) => codes.includes(f.code));
const rowKey = (c) => (c.id ? `r${c.id}` : `c${c.caseId}`);
const average = (list) => (list.length ? Math.round((total(list, (x) => x) / list.length) * 10) / 10 : '-');

function Breakdown({ rows }) {
  const [dim, setDim] = useState('division');
  const groups = new Map();
  rows.forEach((c) => {
    const name = DIMENSIONS[dim][1](c);
    const key = `${name}|${c.currency}`;
    if (!groups.has(key)) groups.set(key, { key, name, currency: c.currency, list: [] });
    groups.get(key).list.push(c);
  });
  const data = [...groups.values()].map((g) => {
    const value = total(g.list, (c) => c.amount);
    const paid = total(g.list, (c) => c.pay.paid);
    const all = total(rows.filter((c) => c.currency === g.currency), (c) => c.amount);
    return {
      ...g, count: g.list.length, value, paid, remaining: value - paid, overdue: total(g.list, (c) => c.pay.overdue),
      share: all ? Math.round((value / all) * 1000) / 10 : 0,
      bad: g.list.filter((c) => c.flags.some((f) => f.level === 'bad')).length,
    };
  }).sort((a, b) => b.value - a.value);
  const num = (key, label) => ({ key, label, num: true, value: (r) => r[key], render: (r) => money(r[key]) });
  const columns = [
    { key: 'name', label: DIMENSIONS[dim][0], value: (r) => `${r.name} ${r.currency}`, render: (r) => <>{r.name}<br /><small className="muted">{r.currency}</small></> },
    { key: 'count', label: 'Số hợp đồng', num: true, value: (r) => r.count },
    num('value', 'Giá trị'),
    { key: 'share', label: 'Tỷ trọng %', num: true, value: (r) => r.share },
    num('paid', 'Đã trả'),
    num('remaining', 'Còn lại'),
    num('overdue', 'Trả quá hạn'),
    { key: 'bad', label: 'Cần xử lý ngay', num: true, value: (r) => r.bad },
  ];
  return (
    <DataTable columns={columns} rows={data} rowKey="key" exportName="hop-dong-theo-nhom" empty="Chưa có hợp đồng nào."
      filters={(
        <select aria-label="Phân tích theo" value={dim} onChange={(e) => setDim(e.target.value)}>
          {Object.entries(DIMENSIONS).map(([key, [label]]) => <option key={key} value={key}>{`Theo ${label.toLowerCase()}`}</option>)}
        </select>
      )} />
  );
}

// Dòng tiền phải trả 6 tháng tới, gồm cả khoản đã quá hạn.
function Forecast({ rows, today }) {
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7));
  const open = rows.filter((c) => c.state === 'ACTIVE').flatMap((c) => c.milestones.filter((m) => !m.paidOn).map((m) => ({ ...m, currency: c.currency })));
  const lines = [
    ['Quá hạn', open.filter((m) => m.dueDate < today)],
    ...months.map((ym) => [`${ym.slice(5)}/${ym.slice(0, 4)}`, open.filter((m) => m.dueDate >= today && m.dueDate.startsWith(ym))]),
  ];
  return (
    <section className="card">
      <h3>Dòng tiền phải trả 6 tháng tới</h3>
      <dl className="plan-info">
        {lines.map(([label, list]) => <div key={label}><dt>{label}</dt><dd>{byCurrency(list, (m) => m.amount)}</dd></div>)}
      </dl>
    </section>
  );
}

export default function ContractReport() {
  const [data, setData] = useState(null);
  const [help, setHelp] = useState(false);
  const closeHelp = useCallback(() => setHelp(false), []);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('overview');
  const [filters, setFilters] = useState({ division: '', supplier: '', kind: '', currency: '', year: '', party: '', form: '', reviewed: '', state: 'ACTIVE' });
  const [codes, setCodes] = useState(null);
  const [more, setMore] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const load = useCallback(() => { api('/contracts').then(setData).catch((e) => setError(e.message)); }, []);
  useEffect(load, [load]);

  if (!data) {
    return (
      <>
        <PageHead title="Theo dõi hợp đồng" />
        {error ? <Alerts error={error} /> : <Skeleton />}
      </>
    );
  }

  const match = (c, pick) => Object.entries(pick).every(([key, v]) => !v || filters[key] === '' || v === filters[key]);
  const rows = data.contracts.filter((c) => match(c, {
    division: c.division || '-', supplier: c.supplierName || '-', kind: c.kind, currency: c.currency, year: year(c), state: c.state,
    party: c.partyType || '-', form: c.form || '-', reviewed: c.reviewed,
  }));
  const pipeline = data.pipeline.filter((p) => match(p, { division: p.division || '-', supplier: p.supplierName || '-', kind: p.docType, currency: p.currency }));
  const options = (pick) => [...new Set([...data.contracts, ...data.pipeline].map(pick))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'vi'));
  const select = (key, label, list) => (
    <label>{label}
      <select value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
        <option value="">Tất cả</option>
        {list.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
  const same = (list) => list.map((v) => [v, v]);
  // Số bộ lọc phụ đang chọn, để thu gọn vẫn biết danh sách đang bị lọc.
  const extra = ['kind', 'currency', 'year', 'party', 'form'].filter((key) => filters[key] !== '').length;
  const jump = (next) => { setCodes(next); setTab('alerts'); };

  const open = (c) => () => { setMsg(''); setEditing(c); };
  const nameCell = (c) => (
    <>
      {c.caseId ? <Link to={`/review/cases/${c.caseId}`}>{c.number}</Link> : <b>{c.number}</b>}
      <br /><small className="muted">{c.title}</small>
    </>
  );
  const flagCell = (c) => (c.flags.length ? c.flags.map((f) => <span key={f.code} className={`badge ${LEVEL[f.level][0]}`}>{f.text}</span>) : '-');
  const num = (key, label, value) => ({ key, label, num: true, value, render: (r) => money(value(r)) });
  const amount = (label, value) => ({ key: 'amount', label, num: true, value, render: (r) => <>{money(value(r))}<br /><small className="muted">{r.currency}</small></> });
  const listColumns = [
    { key: 'number', label: 'Hợp đồng', value: (c) => `${c.number} ${c.title}`, render: nameCell },
    { key: 'supplier', label: 'Nhà cung cấp', value: (c) => c.supplierName || '-', render: (c) => <>{c.supplierName || '-'}<br /><small className="muted">{c.division || '-'} · {KIND[c.kind]}</small></> },
    amount('Giá trị', (c) => c.amount),
    num('paid', 'Đã trả', (c) => c.pay.paid),
    { key: 'end', label: 'Hết hiệu lực', value: (c) => c.endDate || '', render: (c) => <>{day(c.endDate)}{c.daysLeft !== null && <><br /><small className="muted">{c.daysLeft < 0 ? `Quá ${-c.daysLeft} ngày` : `Còn ${c.daysLeft} ngày`}</small></>}</> },
    { key: 'state', label: 'Tình trạng', value: (c) => STATE[c.state][1], render: (c) => <span className={`badge ${STATE[c.state][0]}`}>{STATE[c.state][1]}</span> },
    { key: 'flags', label: 'Cảnh báo', wrap: true, value: (c) => c.flags.map((f) => f.text).join('; ') || '-', render: flagCell },
  ];
  const editAction = data.canEdit ? (c) => <button type="button" className="outline" onClick={open(c)}>{c.id ? 'Cập nhật' : 'Khai báo'}</button> : undefined;

  const payRows = rows.flatMap((c) => c.milestones.map((m) => ({ ...m, key: `${c.id}-${m.id}`, contract: c, currency: c.currency })));
  const payState = (m) => (m.paidOn ? 'Đã trả' : m.dueDate < data.today ? 'Quá hạn' : 'Chưa đến hạn');
  const payColumns = [
    { key: 'number', label: 'Hợp đồng', value: (m) => m.contract.number, render: (m) => nameCell(m.contract) },
    { key: 'title', label: 'Đợt', value: (m) => m.title, render: (m) => <>{m.title}<br /><small className="muted">{PAY_KIND[m.kind]}</small></> },
    { key: 'due', label: 'Đến hạn', value: (m) => m.dueDate, render: (m) => day(m.dueDate) },
    amount('Số tiền', (m) => m.amount),
    { key: 'accepted', label: 'Nghiệm thu', value: (m) => m.acceptedOn || '', render: (m) => day(m.acceptedOn) },
    { key: 'paid', label: 'Đã trả', num: true, value: (m) => m.paidAmount || 0, render: (m) => (m.paidOn ? <>{money(m.paidAmount)}<br /><small className="muted">{day(m.paidOn)}</small></> : '-') },
    { key: 'status', label: 'Trạng thái', value: payState, render: (m) => <span className={`badge ${m.paidOn ? 'APPROVED' : m.dueDate < data.today ? 'REJECTED' : 'DRAFT'}`}>{payState(m)}</span> },
  ];

  const alerts = rows.flatMap((c) => c.flags.filter((f) => !codes || codes.includes(f.code)).map((f) => ({ ...f, key: `${rowKey(c)}-${f.code}`, contract: c })));
  const rank = { bad: 0, warn: 1, info: 2 };
  alerts.sort((a, b) => rank[a.level] - rank[b.level]);
  const alertColumns = [
    { key: 'level', label: 'Mức độ', value: (a) => LEVEL[a.level][1], render: (a) => <span className={`badge ${LEVEL[a.level][0]}`}>{LEVEL[a.level][1]}</span> },
    { key: 'group', label: 'Nhóm', value: (a) => GROUP[a.group] },
    { key: 'text', label: 'Vấn đề', wrap: true, value: (a) => a.text },
    { key: 'number', label: 'Hợp đồng', value: (a) => a.contract.number, render: (a) => nameCell(a.contract) },
    { key: 'supplier', label: 'Nhà cung cấp', value: (a) => a.contract.supplierName || '-' },
    { key: 'owner', label: 'Người phụ trách', value: (a) => a.contract.ownerName || '-' },
  ];

  const renewals = rows.filter((c) => c.review).sort((a, b) => a.review.deadline.localeCompare(b.review.deadline));
  const sideCell = (side) => ({
    key: side, label: side === 'FAD' ? 'FAD' : 'Pháp chế', value: (c) => (c.review.sides[side] ? DECISION[c.review.sides[side].decision] : 'Chưa rà soát'),
    render: (c) => {
      const a = c.review.sides[side];
      return a ? <>{DECISION[a.decision]}<br /><small className="muted">{a.reviewerName} · {day(a.reviewedDate)}</small></> : <span className="muted">Chưa rà soát</span>;
    },
  });
  const renewalColumns = [
    { key: 'number', label: 'Hợp đồng', value: (c) => `${c.number} ${c.title}`, render: nameCell },
    { key: 'clause', label: 'Điều khoản tự gia hạn', wrap: true, value: (c) => c.renewalClause || '-' },
    { key: 'cycle', label: 'Ngày gia hạn', value: (c) => c.review.cycle, render: (c) => day(c.review.cycle) },
    { key: 'deadline', label: 'Hạn phản hồi', value: (c) => c.review.deadline, render: (c) => day(c.review.deadline) },
    sideCell('FAD'),
    sideCell('LEGAL'),
    { key: 'status', label: 'Trạng thái', value: (c) => REVIEW[c.review.status][1], render: (c) => <span className={`badge ${REVIEW[c.review.status][0]}`}>{REVIEW[c.review.status][1]}</span> },
  ];
  const reviewAction = data.reviewSides.length ? (c) => (
    <button type="button" className="outline" disabled={c.review.status === 'NOT_YET'} data-why="Chưa đến kỳ rà soát của hợp đồng này."
      onClick={() => { setMsg(''); setReviewing(c); }}>Ghi kết quả</button>
  ) : undefined;

  const pipelineColumns = [
    { key: 'code', label: 'Hồ sơ', value: (p) => p.code, render: (p) => <><Link to={`/review/cases/${p.id}`}>{p.code}</Link><br /><small className="muted">{p.title}</small></> },
    { key: 'supplier', label: 'Nhà cung cấp', value: (p) => p.supplierName || '-' },
    { key: 'status', label: 'Trạng thái', value: (p) => STATUS_LABEL[p.status] || p.status, render: (p) => <><Badge status={p.status} />{p.overdue && <span className="badge TU_CHOI">Quá hạn</span>}</> },
    { key: 'round', label: 'Vòng', num: true, value: (p) => p.round },
    { key: 'openDays', label: 'Số ngày từ lúc gửi', num: true, value: (p) => p.openDays },
    { key: 'idleDays', label: 'Số ngày chưa cập nhật', num: true, value: (p) => p.idleDays },
  ];

  const active = rows.filter((c) => c.state === 'ACTIVE');
  const value = total(active, (c) => c.amount);
  const suppliers = new Map();
  active.forEach((c) => suppliers.set(c.supplierName || '-', (suppliers.get(c.supplierName || '-') || 0) + c.amount));
  const oneCurrency = new Set(active.map((c) => c.currency)).size === 1;
  const top5 = oneCurrency && value ? Math.round(([...suppliers.values()].sort((a, b) => b - a).slice(0, 5).reduce((n, x) => n + x, 0) / value) * 100) : null;
  const cycles = rows.map((c) => c.cycleDays).filter((n) => n !== null);
  const rounds = rows.map((c) => c.rounds).filter((n) => n !== null);

  return (
    <>
      <PageHead title="Theo dõi hợp đồng" note="Thời hạn, thanh toán, bảo lãnh, tuân thủ và tiến độ ký. Số tiền không cộng gộp giữa các loại tiền.">
        <button type="button" className="outline" onClick={() => setHelp(true)}><Icon name="help" size={16} />Hướng dẫn nhanh</button>
        {data.canEdit && <button type="button" className="outline" onClick={() => { setMsg(''); setImporting(true); }}>Nhập từ Excel</button>}
        {data.canEdit && <button type="button" onClick={open({})}>Thêm hợp đồng</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      {help && (
        <Modal title="Hướng dẫn nhanh" drawer onClose={closeHelp}>
          <p>Nhắc hạn mỗi ngày: điều phối viên, người xác nhận hợp đồng và người phụ trách (ghi đúng họ tên tài khoản). Mốc: hết hiệu lực 90, 30, 7 ngày; báo không gia hạn và bảo lãnh 30, 7 ngày; thanh toán 7 ngày; khi quá hạn. Email chỉ gửi khi đã cấu hình hộp thư.</p>
          <p>Hợp đồng ký qua cổng có điều khoản tự gia hạn được app tự đánh dấu từ bản Word. Mỗi năm FAD và Pháp chế được yêu cầu rà soát, mở 60 ngày trước hạn phản hồi.</p>
        </Modal>
      )}
      <Kpis items={[
        { label: 'Hợp đồng trong bộ lọc', value: rows.length, note: `${suppliers.size} nhà cung cấp đang hiệu lực`, onClick: () => setTab('list') },
        { label: 'Giá trị', value: byCurrency(rows, (c) => c.amount), note: `Đã trả: ${byCurrency(rows, (c) => c.pay.paid)}`, onClick: () => setTab('list') },
        { label: 'Phải trả trong 30 ngày', value: byCurrency(active, (c) => c.pay.dueSoon), note: `Quá hạn: ${byCurrency(active, (c) => c.pay.overdue)}`, onClick: () => setTab('payments') },
        ...[CARDS[0], CARDS[3]].map(([label, list]) => {
          const count = rows.filter((c) => has(c, list)).length;
          return { label, value: count, bad: count > 0, onClick: () => jump(list) };
        }),
      ]} />
      <div className="card form-grid">
        {select('division', 'Khối, Phòng ban', same(options((c) => c.division || '-')))}
        {select('supplier', 'Nhà cung cấp', same(options((c) => c.supplierName || '-')))}
        {select('reviewed', 'Rà soát', Object.entries(REVIEWED))}
        {select('state', 'Tình trạng', Object.entries(STATE).map(([k, v]) => [k, v[1]]))}
        <button type="button" className="outline filter-more" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? 'Thu gọn' : extra ? `Lọc thêm (${extra})` : 'Lọc thêm'}
        </button>
        {more && (
          <>
            {select('kind', 'Loại', Object.entries(KIND))}
            {select('currency', 'Tiền tệ', same(options((c) => c.currency)))}
            {select('year', 'Năm ký', same([...new Set(data.contracts.map(year))].sort()))}
            {select('party', 'Loại đối tác', Object.entries(PARTY))}
            {select('form', 'Hình thức', Object.entries(FORM))}
          </>
        )}
      </div>
      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button type="button" key={key} className={tab === key ? 'on' : ''} aria-pressed={tab === key} onClick={() => { setTab(key); setCodes(null); }}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <section className="card">
            <div className="checks row">
              {CARDS.filter((_, i) => i !== 0 && i !== 3).map(([label, list]) => (
                <button type="button" key={label} className="check" onClick={() => jump(list)}>{label}: <b>{rows.filter((c) => has(c, list)).length}</b></button>
              ))}
            </div>
            <dl className="plan-info">
              <div><dt>Tập trung 5 NCC lớn nhất</dt><dd>{top5 === null ? '-' : `${top5}%`}</dd></div>
              <div><dt>Đang xử lý</dt><dd><button type="button" className="link-btn" onClick={() => setTab('pipeline')}>{pipeline.length}</button> · {`Quá hạn rà soát: ${pipeline.filter((p) => p.overdue).length}`}</dd></div>
              <div><dt>Chờ ký, chờ bản ký</dt><dd>{pipeline.filter((p) => p.status === 'DAT_YEU_CAU').length}</dd></div>
              <div><dt>Số ngày từ gửi đến ký, trung bình</dt><dd>{average(cycles)}</dd></div>
              <div><dt>Số vòng đàm phán, trung bình</dt><dd>{average(rounds)}</dd></div>
            </dl>
          </section>
          <Forecast rows={rows} today={data.today} />
          <Breakdown rows={rows} />
        </>
      )}
      {tab === 'list' && <DataTable columns={listColumns} rows={rows.map((c) => ({ ...c, key: rowKey(c) }))} rowKey="key" actions={editAction} exportName="danh-sach-hop-dong" empty="Chưa có hợp đồng nào." />}
      {tab === 'stats' && <Statistics rows={rows.map((c) => ({ ...c, key: rowKey(c) }))} actions={editAction} />}
      {tab === 'payments' && <DataTable columns={payColumns} rows={payRows} rowKey="key" exportName="dot-thanh-toan" empty="Chưa khai đợt thanh toán nào." />}
      {tab === 'alerts' && (
        <DataTable columns={alertColumns} rows={alerts} rowKey="key" exportName="canh-bao-hop-dong" empty="Không có cảnh báo."
          filters={codes && <button type="button" className="outline" onClick={() => setCodes(null)}>Xem tất cả cảnh báo</button>}
          actions={data.canEdit ? (a) => <button type="button" className="outline" onClick={open(a.contract)}>{a.contract.id ? 'Cập nhật' : 'Khai báo'}</button> : undefined} />
      )}
      {tab === 'renewal' && <DataTable columns={renewalColumns} rows={renewals.map((c) => ({ ...c, key: rowKey(c) }))} rowKey="key" actions={reviewAction} exportName="ra-soat-tu-gia-han" empty="Chưa có hợp đồng tự gia hạn." />}
      {tab === 'corrections' && (
        <CorrectionTable items={data.corrections} contracts={data.contracts} canApprove={data.canApprove} userId={data.userId}
          onDone={() => { setMsg('Đã xử lý đề nghị đính chính.'); load(); }} />
      )}
      {tab === 'pipeline' && <DataTable columns={pipelineColumns} rows={pipeline} exportName="hop-dong-dang-xu-ly" empty="Không có hợp đồng đang xử lý." />}

      {reviewing && (
        <AnnualReview contract={reviewing} sides={data.reviewSides} onClose={() => setReviewing(null)}
          onDone={() => { setReviewing(null); setMsg('Đã lưu kết quả rà soát.'); load(); }} />
      )}
      {importing && (
        <ContractImport onClose={() => setImporting(false)}
          onDone={(n) => { setImporting(false); setMsg(`Đã nạp ${n} hợp đồng.`); load(); }} />
      )}
      {editing && (
        <ContractForm contract={editing} contracts={data.contracts} divisions={data.divisions} onClose={() => setEditing(null)}
          onDone={(pending) => { setEditing(null); setMsg(pending ? 'Đã lưu. Phần đính chính đang chờ FAD duyệt.' : 'Đã lưu hợp đồng.'); load(); }} />
      )}
    </>
  );
}
