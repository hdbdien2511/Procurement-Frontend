// Tổng quan quy trình: mẫu luồng đã cấu hình và hồ sơ đang chạy, để kiểm soát tập trung.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Badge, Duty, ROLE_LABEL } from '../status';
import { Alerts, DataTable, PageHead, Skeleton } from '../ui';
import { FLOW_GROUPS, RunningDiagram, TemplateDiagram } from './overview/FlowDiagram';
import { TYPES } from './Workflows';

const date = (v) => (v ? new Date(v).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-');
const scopeText = (t) => (t.scopeType === 'DEFAULT' ? 'Mặc định toàn công ty' : `${t.scopeType === 'GROUP' ? 'Khối' : 'Phòng'} ${t.scopeValue}`);
const VIEW_KEY = 'flowOverviewView';
const templateLink = (t) => `/quan-tri/workflows?type=${t.type}&scope=${encodeURIComponent(`${t.scopeType}:${t.scopeValue}`)}`;
const stageText = (r) => (r.stepName ? `${r.stepNo}/${r.stepCount}. ${r.stepName}` : 'Ngoài bước duyệt');

export default function WorkflowOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('');
  const [lateOnly, setLateOnly] = useState(false);
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'diagram');
  const pickView = (next) => { localStorage.setItem(VIEW_KEY, next); setView(next); };

  const load = useCallback(() => {
    setError('');
    api('/flow-monitor').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const types = FLOW_GROUPS.find(([key]) => key === type)?.[2];
  const running = data.running.filter((r) => (!types || types.includes(r.type)) && (!lateOnly || r.overdue));
  const templates = data.templates.filter((t) => !types || types.includes(t.type)).map((t) => ({ ...t, id: `${t.type}|${t.scopeType}|${t.scopeValue}` }));
  const stats = [
    ['Mẫu luồng', data.templates.length],
    ['Hồ sơ đang chạy', data.running.length],
    ['Quá hạn', data.running.filter((r) => r.overdue).length],
    ['Mẫu thiếu người xử lý', data.templates.filter((t) => t.vacant.length).length],
  ];

  return (
    <>
      <PageHead title="Tổng quan quy trình">
        <button type="button" className="outline" onClick={load}>Tải lại</button>
      </PageHead>
      <Alerts error={error} />
      <div className="card stats">
        {stats.map(([name, value]) => <div key={name} className="fc-stat"><span className="muted">{name}</span><b>{value}</b></div>)}
      </div>
      <div className="card">
        <div className="row">
          <label>Loại quy trình
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Tất cả</option>
              {FLOW_GROUPS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label>Hồ sơ đang chạy
            <select value={lateOnly ? '1' : ''} onChange={(e) => setLateOnly(!!e.target.value)}>
              <option value="">Tất cả</option>
              <option value="1">Chỉ quá hạn</option>
            </select>
          </label>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {[['diagram', 'Sơ đồ'], ['table', 'Bảng']].map(([key, label]) => (
          <button type="button" role="tab" key={key} aria-selected={view === key} className={view === key ? 'on' : ''} onClick={() => pickView(key)}>{label}</button>
        ))}
      </div>

      <h3>Quy trình đã khởi tạo</h3>
      {view === 'diagram' ? <TemplateDiagram templates={templates} scopeText={scopeText} date={date} linkTo={templateLink} /> : <DataTable
          rows={templates}
          empty="Chưa có quy trình."
          columns={[
            { key: 'type', label: 'Quy trình', render: (t) => TYPES[t.type] },
            { key: 'scope', label: 'Phạm vi', render: scopeText },
            { key: 'external', label: 'Cho ký ngoài', render: (t) => t.steps.filter((s) => s.externalRole).map((s) => s.name).join(', ') || 'Không' },
            {
              key: 'steps', label: 'Các bước',
              render: (t) => t.steps.map((s, i) => <span className="hop" key={i}>{i ? '→ ' : ''}<Duty kind={s.kind} /> {ROLE_LABEL[s.role] || s.role} </span>),
            },
            { key: 'vacant', label: 'Tình trạng', render: (t) => (t.vacant.length ? <span className="badge TU_CHOI">{`Thiếu người: ${t.vacant.join(', ')}`}</span> : <span className="badge ACTIVE">Đủ người</span>) },
            { key: 'updatedAt', label: 'Cập nhật', render: (t) => (t.updatedAt ? `${date(t.updatedAt)} · ${t.updatedByName || '-'}` : 'Mặc định hệ thống') },
            { key: 'open', label: '', render: (t) => <Link className="btn outline" to={templateLink(t)}>Cấu hình</Link> },
          ]}
      />}

      <h3>{`Hồ sơ đang chạy (${running.length})`}</h3>
      {view === 'diagram' ? <RunningDiagram running={running} date={date} /> : <DataTable
          rows={running.map((r) => ({ ...r, key: `${r.type}-${r.id}` }))}
          rowKey="key"
          empty="Không có hồ sơ đang chạy."
          columns={[
            { key: 'code', label: 'Hồ sơ' },
            { key: 'type', label: 'Quy trình', render: (r) => TYPES[r.type] },
            { key: 'division', label: 'Phòng ban', render: (r) => r.division || '-' },
            { key: 'status', label: 'Trạng thái', render: (r) => <Badge status={r.status} /> },
            { key: 'stage', label: 'Bước hiện tại', render: stageText },
            { key: 'people', label: 'Người đang giữ', render: (r) => r.people.join(', ') || '-' },
            { key: 'since', label: 'Ngày gửi', render: (r) => date(r.since) },
            { key: 'dueAt', label: 'Hạn', render: (r) => <span className={r.overdue ? 'neg' : ''}>{date(r.dueAt)}{r.overdue ? ' (quá hạn)' : ''}</span> },
          ]}
      />}
    </>
  );
}
