import { useEffect, useState } from 'react';
import { api, money } from '../api';
import { Alerts, DataTable, PageHead } from '../ui';

export default function Control() {
  const [rows, setRows] = useState([]);
  const [year, setYear] = useState('');
  const [division, setDivision] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/budget-control').then((d) => setRows(d.rows)).catch((e) => setError(e.message));
  }, []);

  const list = rows.filter((r) => (!year || r.year === Number(year)) && (!division || r.division === division));
  const sum = (k) => money(list.reduce((s, r) => s + r[k], 0));
  const num = (key, label) => ({ key, label, num: true, render: (r) => <span className={r[key] < 0 ? 'neg' : ''}>{money(r[key])}</span> });
  const columns = [
    { key: 'year', label: 'Năm' },
    { key: 'division', label: 'Khối' },
    { key: 'costCode', label: 'Mã chi phí (L8)' },
    { key: 'costCenter', label: 'Cost Center' },
    { key: 'projectCode', label: 'Dự án (L10)', value: (r) => r.projectCode || '-' },
    { key: 'expenseType', label: 'BAU/NEW' },
    num('budget', 'Dự toán'),
    num('reserved', 'Tạm giữ'),
    num('actual', 'Thực chi'),
    num('remaining', 'Còn lại'),
  ];
  const filter = (label, value, set, field) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(rows.map((r) => r[field]))].sort().map((v) => <option key={v}>{v}</option>)}
    </select>
  );

  return (
    <>
      <PageHead title="Budget Control" note={`Dự toán ${sum('budget')} · Tạm giữ ${sum('reserved')} · Thực chi ${sum('actual')} · Còn lại ${sum('remaining')} (VND)`} />
      <Alerts error={error} />
      <DataTable
        columns={columns}
        rows={list}
        rowKey="lineId"
        exportName="budget-control"
        empty="Chưa có ngân sách đang hiệu lực."
        filters={<>{filter('Mọi năm', year, setYear, 'year')}{filter('Mọi Khối', division, setDivision, 'division')}</>}
      />
    </>
  );
}
