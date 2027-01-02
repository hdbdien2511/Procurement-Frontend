import { useEffect, useState } from 'react';
import { Kpis, compact } from '../workspace';
import { Link } from 'react-router-dom';
import { api, money } from '../api';
import { useAuth } from '../auth';
import { Alerts, DataTable, PageHead } from '../ui';

export default function Control() {
  const { user, can } = useAuth();
  const [group, setGroup] = useState('');
  const [rows, setRows] = useState([]);
  const [year, setYear] = useState('');
  const [division, setDivision] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-control').then((d) => setRows(d.rows)).catch((e) => setError(e.message));
  }, []);

  const list = rows.filter((r) => (!year || r.year === Number(year)) && (!division || r.division === division) && (!group || r.groupName === group));
  const sum = (k) => money(list.reduce((s, r) => s + r[k], 0));
  const num = (key, label) => ({ key, label, num: true, render: (r) => <span className={r[key] < 0 ? 'neg' : ''}>{money(r[key])}</span> });
  const columns = [
    { key: 'year', label: 'Năm' },
    { key: 'groupName', label: 'Khối', value: (r) => r.groupName || '' },
    { key: 'division', label: 'Phòng ban' },
    { key: 'budgetLevel', label: 'Nhóm ngân sách', value: (r) => r.budgetLevel || '' },
    { key: 'costCode', label: 'Mã chi phí (L8)' },
    { key: 'costName', label: 'Tên mã' },
    { key: 'costCenter', label: 'Cost Center' },
    { key: 'projectCode', label: 'Dự án (L10)', value: (r) => r.projectCode || '-' },
    { key: 'expenseType', label: 'BAU/NEW' },
    // Số gốc đặt cạnh các thay đổi trong năm và số hiện hành.
    num('original', 'Ngân sách gốc'),
    num('supplement', 'Bổ sung'),
    num('transfer', 'Điều chuyển'),
    num('adjust', 'Điều chỉnh'),
    num('budget', 'Hiện hành'),
    num('reserved', 'Tạm giữ'),
    num('actual', 'Thực chi'),
    num('remaining', 'Còn lại'),
  ];
  const filter = (label, value, set, field) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(rows.map((r) => r[field]).filter(Boolean))].sort().map((v) => <option key={v}>{v}</option>)}
    </select>
  );

  return (
    <>
      <Kpis items={[['original', 'Ngân sách gốc'], ['budget', 'Hiện hành'], ['reserved', 'Tạm giữ'], ['actual', 'Thực chi'], ['remaining', 'Còn lại']].map(([key, label]) => {
        const value = list.reduce((s, r) => s + r[key], 0);
        return { label, value: compact(value), note: 'VND', bad: value < 0, title: `${sum(key)} VND` };
      })} />
      <PageHead title="Theo dõi chi tiêu (Budget Control)">
        {can('budget_adjustment.create') && <Link className="btn outline" to="/adjustments?new=1">Điều chỉnh, bổ sung</Link>}
        {can('budget_plan.import') && <Link className="btn outline" to="/import">Nạp từ file</Link>}
        {can('budget_plan.edit') && <Link className="btn" to="/plans?new=1">+ Thêm mới ngân sách</Link>}
      </PageHead>
      <Alerts error={error} />
      <DataTable
        columns={columns}
        rows={list}
        actions={(r) => user.divisions.includes(r.division) && r.year >= new Date().getFullYear() && r.remaining > 0
          && <Link className="btn outline" to={`/purchasing?line=${r.lineId}`}>Đề nghị chi</Link>}
        rowKey="lineId"
        exportName="budget-control"
        empty="Chưa có ngân sách đang hiệu lực. Số liệu hiện sau khi FAD áp dụng chính thức ở trang Tổng hợp ngân sách."
        filters={<>{filter('Mọi năm', year, setYear, 'year')}{filter('Mọi Khối', group, setGroup, 'groupName')}{filter('Mọi Phòng ban', division, setDivision, 'division')}</>}
      />
    </>
  );
}
