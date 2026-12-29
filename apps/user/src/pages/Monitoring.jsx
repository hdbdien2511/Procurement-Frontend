import { useEffect, useState } from 'react';
import { api } from '../api';
import { Alerts, PageHead } from '../ui';

const REFRESH_MS = 30000;
const pct = (v) => (v == null ? '-' : `${v.toFixed(1)}%`);
const bytes = (v) => {
  if (v == null) return '-';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(v || 1) / Math.log(1024))));
  return `${(v / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
};
const time = (ms) => new Date(ms).toLocaleString('vi-VN');

function Badge({ ok, yes, no }) {
  if (ok == null) return <span className="badge">Chưa có số liệu</span>;
  return <span className={`badge ${ok ? 'ACTIVE' : 'REJECTED'}`}>{ok ? yes : no}</span>;
}

function Stat({ label, value, warn }) {
  return (
    <div className="card stat">
      <div>
        <small>{label}</small>
        <strong className={warn ? 'mon-warn' : ''}>{value}</strong>
      </div>
    </div>
  );
}

function Chart({ title, lines, format, max }) {
  const points = lines.flatMap((l) => l.data).filter((p) => p[1] != null);
  if (!points.length) return <div className="card"><h4>{title}</h4><p className="hint">Chưa có số liệu.</p></div>;
  const from = Math.min(...points.map((p) => p[0]));
  const span = Math.max(...points.map((p) => p[0])) - from || 1;
  const top = max || Math.max(...points.map((p) => p[1])) * 1.1 || 1;
  const path = (data) => data
    .filter((p) => p[1] != null)
    .map((p) => `${(((p[0] - from) / span) * 600).toFixed(1)},${(120 - (p[1] / top) * 120).toFixed(1)}`)
    .join(' ');
  return (
    <div className="card">
      <h4>{title}</h4>
      <p className="hint">
        {lines.map((l) => (
          <span key={l.label} className="mon-legend"><i style={{ background: l.color }} />{l.label}: {format(l.data.at(-1)?.[1])}</span>
        ))}
      </p>
      <svg className="mon-chart" viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label={title}>
        {lines.map((l) => <polyline key={l.label} points={path(l.data)} style={{ stroke: l.color }} />)}
      </svg>
      <p className="hint mon-axis"><span>{time(from)}</span><span>đỉnh trục: {format(top)}</span></p>
    </div>
  );
}

function Table({ title, head, rows, empty }) {
  return (
    <div className="card">
      <h4>{title}</h4>
      {rows.length === 0 ? <p className="hint">{empty || 'Chưa có số liệu.'}</p> : (
        <div className="table-scroll tall">
          <table>
            <thead><tr>{head.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {rows.map((cells, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <tr key={i}>{cells.map((c, j) => <td key={head[j]}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Monitoring() {
  const [hours, setHours] = useState(6);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () => api(`/monitoring?hours=${hours}`)
      .then((d) => { if (alive) { setData(d); setError(''); } })
      .catch((e) => { if (alive) setError(e.message); });
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [hours]);

  const head = (
    <PageHead
      title="Giám sát hạ tầng"
      note={data ? `Cập nhật lúc ${time(data.at)}, tự làm mới mỗi 30 giây.` : error ? 'Chưa có số liệu, tự thử lại mỗi 30 giây.' : 'Đang tải...'}
    />
  );
  if (!data) return <>{head}<Alerts error={error} /></>;

  const { host, charts, postgres, redis } = data;
  const disk = host.disks.reduce((m, d) => Math.max(m, d.used ?? 0), 0);

  return (
    <>
      {head}
      <Alerts error={error} />
      {data.unavailable.length > 0 && <div className="alert error">Không đọc được: {data.unavailable.join(', ')}.</div>}

      <div className="stats">
        <Stat label="CPU máy chủ" value={pct(host.cpu)} warn={host.cpu > 85} />
        <Stat label="RAM máy chủ" value={pct(host.ram)} warn={host.ram > 85} />
        <Stat label="Ổ đĩa đầy nhất" value={host.disks.length ? pct(disk) : '-'} warn={disk > 80} />
        <Stat label="Cảnh báo đang bật" value={data.unavailable.includes('Alertmanager') ? '-' : data.alerts.length} warn={data.alerts.length > 0} />
      </div>

      <Table
        title="Cảnh báo đang bật"
        head={['Mức', 'Mã', 'Nội dung', 'Từ lúc']}
        empty={data.unavailable.includes('Alertmanager') ? 'Không đọc được cảnh báo.' : 'Không có cảnh báo nào.'}
        rows={data.alerts.map((a) => [
          <span className={`badge ${a.severity === 'critical' ? 'REJECTED' : 'PENDING'}`}>{a.severity === 'critical' ? 'Nghiêm trọng' : 'Cảnh báo'}</span>,
          a.mon, a.summary, time(a.since),
        ])}
      />

      <div className="filters">
        <label>
          Khoảng thời gian{' '}
          <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            <option value={1}>1 giờ</option>
            <option value={6}>6 giờ</option>
            <option value={24}>24 giờ</option>
          </select>
        </label>
      </div>
      <div className="grid-3">
        <Chart title="CPU" max={100} format={pct} lines={[{ label: 'CPU', color: 'var(--chart-actual)', data: charts.cpu }]} />
        <Chart title="RAM" max={100} format={pct} lines={[{ label: 'RAM', color: 'var(--chart-actual)', data: charts.ram }]} />
        <Chart
          title="Mạng (mỗi giây)"
          format={bytes}
          lines={[
            { label: 'Nhận', color: 'var(--chart-actual)', data: charts.netIn },
            { label: 'Gửi', color: 'var(--chart-reserved)', data: charts.netOut },
          ]}
        />
      </div>

      <Table
        title="Container"
        head={['Dịch vụ', 'Trạng thái', 'CPU', 'RAM', 'Số lần khởi động lại']}
        rows={data.containers.map((c) => [
          c.name,
          <Badge ok={c.running == null ? null : c.running === 1 && c.unhealthy !== 1} yes="Đang chạy" no={c.running === 1 ? 'Unhealthy' : 'Đã dừng'} />,
          pct(c.cpu), bytes(c.memory), c.restarts ?? '-',
        ])}
      />

      <div className="grid-2">
        <Table
          title="Web và API"
          head={['Địa chỉ nội bộ', 'Kết quả', 'Phản hồi']}
          rows={data.endpoints.map((e) => [e.name, <Badge ok={e.up === 1} yes="Phản hồi" no="Lỗi" />, e.seconds == null ? '-' : `${Math.round(e.seconds * 1000)} ms`])}
        />
        <Table
          title="Ổ đĩa"
          head={['Điểm gắn', 'Đã dùng', 'Dung lượng']}
          rows={host.disks.map((d) => [d.name, pct(d.used), bytes(d.size)])}
        />
        <Table
          title="PostgreSQL và Redis"
          head={['Chỉ số', 'Giá trị']}
          rows={[
            ['PostgreSQL', <Badge ok={postgres.up == null ? null : postgres.up === 1} yes="Kết nối được" no="Mất kết nối" />],
            ['Kết nối', `${postgres.connections ?? '-'} / ${postgres.maxConnections ?? '-'}`],
            ['Giao dịch lâu nhất', postgres.longestTx == null ? '-' : `${Math.round(postgres.longestTx)} giây`],
            ['Dung lượng DB', bytes(postgres.size)],
            ['Redis', <Badge ok={redis.up == null ? null : redis.up === 1} yes="Kết nối được" no="Mất kết nối" />],
            ['Bộ nhớ Redis', bytes(redis.memory)],
          ]}
        />
        <Table
          title="Sao lưu và chứng chỉ"
          head={['Mục', 'Kết quả', 'Thời điểm']}
          empty="Chưa ghi nhận lần sao lưu nào."
          rows={[
            ...data.backups.map((b) => [
              b.name === 'db' ? 'Sao lưu CSDL' : 'Sao lưu tệp',
              <Badge ok={b.ok === 1} yes="Thành công" no="Lỗi" />,
              b.at ? time(b.at * 1000) : '-',
            ]),
            ...data.certs.map((c) => [
              `Chứng chỉ ${c.name}`,
              <Badge ok={c.expires * 1000 - data.at > 30 * 86400000} yes="Còn hạn" no="Sắp hết hạn" />,
              time(c.expires * 1000),
            ]),
          ]}
        />
      </div>

      <Table
        title="Log lỗi gần nhất"
        head={['Thời điểm', 'Dịch vụ', 'Nội dung']}
        empty={data.unavailable.includes('Loki') ? 'Không đọc được log.' : 'Không có log lỗi trong khoảng đã chọn.'}
        rows={data.logs.map((l) => [time(l.at), l.service, <code className="mon-log">{l.line}</code>])}
      />
    </>
  );
}
