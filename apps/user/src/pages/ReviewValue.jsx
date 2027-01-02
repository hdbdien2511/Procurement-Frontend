import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { PART_LABEL, useMeta } from '../review';
import { Alerts, DataTable, PageHead, Skeleton } from '../ui';
import { Kpis } from '../workspace';

const number = (n) => Number(n).toLocaleString('vi-VN');
const date = (s) => new Date(s).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const titles = (list) => list.map((r) => `${r.code} ${r.title}`).join('; ') || '-';
// Số dương là giá ký thấp hơn giá đề nghị.
const saving = (r) => (r.amount === null || r.signedAmount === null ? null : r.amount - r.signedAmount);

export default function ReviewValue() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const meta = useMeta(setError);
  useEffect(() => {
    api('/review/value').then(setData).catch((e) => setError(e.message));
  }, []);
  const kind = (code) => meta?.contractKinds.find((k) => k.code === code)?.label || '-';
  const deal = (pick) => data.totals.deals.map((d) => `${number(d[pick])} ${d.currency}`).join(' · ') || '-';
  const columns = [
    { key: 'code', label: 'Hồ sơ', value: (r) => r.code, render: (r) => <><Link to={`/review/cases/${r.caseId}`}>{r.code}</Link><br /><small className="muted">{r.title}</small></> },
    { key: 'contractKind', label: 'Loại hợp đồng', value: (r) => kind(r.contractKind) },
    { key: 'signedAt', label: 'Ngày duyệt', value: (r) => date(r.signedAt) },
    { key: 'rounds', label: 'Số vòng', value: (r) => r.rounds },
    { key: 'total', label: 'Đoạn thay đổi', value: (r) => (r.total === null ? r.note : r.total), render: (r) => (r.total === null ? <small className="muted">{r.note}</small> : <>{r.total}{r.note && <><br /><small className="muted">{r.note}</small></>}</>) },
    { key: 'resolved', label: 'Rủi ro đã xử lý', value: (r) => titles(r.resolved) },
    { key: 'remaining', label: 'Còn lại khi duyệt', value: (r) => titles(r.remaining) },
    { key: 'benefit', label: 'Lợi ích đàm phán', value: (r) => (r.benefit ? `${number(r.benefit.total)} ${r.currency || 'VND'}` : '-') },
    { key: 'saving', label: 'Giảm so đề nghị', value: (r) => (saving(r) === null ? '-' : `${number(saving(r))} ${r.currency}`) },
  ];
  return (
    <>
      <PageHead title="Giá trị rà soát" note="Hợp đồng đã duyệt đã thay đổi gì so với bản nộp đầu." />
      <Alerts error={error} />
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.pending > 0 && <p className="muted">{`Còn ${data.pending} hợp đồng chưa tính. Tải lại trang để tính tiếp.`}</p>}
          <Kpis items={[
            { label: 'Hợp đồng đã duyệt', value: data.totals.contracts, note: `${data.totals.changed} hợp đồng có thay đổi` },
            { label: 'Đoạn thay đổi', value: data.totals.changes, note: `Số tiền ${data.totals.money} · Tỷ lệ % ${data.totals.percent} · Thời hạn ${data.totals.time}` },
            { label: 'Rủi ro đã xử lý', value: data.totals.resolved, note: `Còn lại khi duyệt: ${data.totals.remaining}` },
            { label: 'Giảm so đề nghị', value: data.totals.amounts.length ? data.totals.amounts.map((a) => `${number(a.proposed - a.signed)} ${a.currency}`).join(' · ') : '-', note: 'Chỉ hợp đồng có ghi số tiền ký' },
            { label: 'Tổng lợi ích đàm phán', value: deal('total'), note: `${data.totals.deals.reduce((n, d) => n + d.contracts, 0)} hợp đồng đã nhập số liệu` },
          ]} />
          <section className="card">
            <dl className="plan-info">
              <div><dt>Lợi ích chi phí vốn</dt><dd>{deal('capital')}</dd></div>
              <div><dt>Bảo hành và giữ giá thêm</dt><dd>{data.totals.deals.map((d) => `${number(d.warranty + d.priceHold)} ${d.currency}`).join(' · ') || '-'}</dd></div>
              <div><dt>Rủi ro tạm ứng giảm</dt><dd>{deal('riskReduced')}</dd></div>
            </dl>
          </section>
          <section className="card">
            {data.parts.map((p) => <p key={p.part}><b>{PART_LABEL[p.part] || p.part}</b>: {`rà soát ${p.contracts} hợp đồng, ${p.supplements} lần yêu cầu bổ sung`}</p>)}
            <p className="muted">Thay đổi là khác biệt giữa bản nộp đầu và bản cuối, không tách được do ai đề nghị. Rủi ro tính theo quy tắc rà soát bằng từ khóa.</p>
          </section>
          <DataTable columns={columns} rows={data.rows} rowKey="caseId" exportName="gia-tri-ra-soat" empty="Chưa có hợp đồng nào được duyệt." />
        </>
      )}
    </>
  );
}
