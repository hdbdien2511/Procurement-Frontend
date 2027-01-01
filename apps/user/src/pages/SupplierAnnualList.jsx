import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ask, askText } from '../dialog';
import FlowMap from '../FlowMap';
import { Badge } from '../status';
import { Alerts, DataTable, Modal, PageHead, Req, Skeleton } from '../ui';

const KIND = { ANNUAL: 'Danh sách năm', SUPPLEMENT: 'Bổ sung trong năm' };
const showDate = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '-');
const notApproved = (status) => status !== 'ACTIVE';

const itemColumns = [
  { key: 'serviceType', label: 'Nhóm dịch vụ', value: (i) => i.serviceType || '-', wrap: true },
  { key: 'supplierName', label: 'Nhà cung cấp', wrap: true },
  { key: 'serviceDetail', label: 'Chi tiết dịch vụ', wrap: true },
  { key: 'rank', label: 'Đánh giá', value: (i) => (i.rank ? `${i.rank} · ${i.score} (${i.evaluationYear})` : 'Chưa đánh giá') },
  {
    key: 'supplierStatus', label: 'Hồ sơ NCC', value: (i) => (notApproved(i.supplierStatus) ? 'Chưa duyệt hồ sơ' : 'Đã duyệt'),
    render: (i) => <span className={`badge ${notApproved(i.supplierStatus) ? 'PENDING' : 'ACTIVE'}`}>{notApproved(i.supplierStatus) ? 'Chưa duyệt hồ sơ' : 'Đã duyệt'}</span>,
  },
];
const removedColumn = {
  key: 'removed', label: 'Đã loại', value: (i) => (i.removedAt ? `${showDate(i.removedAt)}: ${i.removedReason}` : '-'), wrap: true,
};

function CycleModal({ year, onClose, onDone }) {
  const [form, setForm] = useState({ year: String(year || new Date().getFullYear()), deadline: '' });
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    try {
      await api('/supplier-list/cycles', { method: 'POST', body: { year: Number(form.year), deadline: form.deadline } });
      onDone(`Đã mở kỳ duyệt danh sách NCC năm ${form.year}.`, Number(form.year));
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Modal title="Mở kỳ hoặc đổi hạn nộp" onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Năm<Req /></span><input required type="number" min={2000} max={2100} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></label>
        <label><span>Hạn Phòng ban nộp<Req /></span><input required type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Đóng</button>
          <button type="submit">Lưu kỳ</button>
        </div>
      </form>
    </Modal>
  );
}

function SubmitModal({ data, onClose, onDone }) {
  const [division, setDivision] = useState(data.writeDivisions[0] || '');
  const [kind, setKind] = useState('ANNUAL');
  const [reason, setReason] = useState('');
  const [rows, setRows] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!division) return;
    setRows(null);
    setError('');
    api(`/supplier-list/candidates?year=${data.year}&division=${encodeURIComponent(division)}`)
      .then(setRows)
      .catch((e) => { setRows([]); setError(e.message); });
  }, [division, data.year]);

  const shown = (rows || []).filter((r) => kind === 'ANNUAL' || !r.listed);
  // Danh sách năm chọn sẵn tất cả; bổ sung thì người lập tự tick NCC mới.
  useEffect(() => {
    setPicked(new Set(kind === 'ANNUAL' ? (rows || []).map((r) => r.entryId) : []));
  }, [rows, kind]);

  const toggle = (id) => setPicked((old) => {
    const next = new Set(old);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/supplier-list/submissions', {
        method: 'POST',
        body: { year: data.year, division, kind, reason: reason || null, entryIds: shown.filter((r) => picked.has(r.entryId)).map((r) => r.entryId) },
      });
      onDone(`Đã gửi danh sách NCC của ${division} đi rà soát.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={`Trình danh sách NCC năm ${data.year}`} wide onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <label><span>Phòng ban<Req /></span>
          <select value={division} onChange={(e) => setDivision(e.target.value)}>
            {data.writeDivisions.map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <label><span>Loại trình<Req /></span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="full"><span>Lý do{kind === 'SUPPLEMENT' && <Req />}</span><textarea rows={2} maxLength={1000} required={kind === 'SUPPLEMENT'} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <div className="full">
          {!rows && <Skeleton />}
          {rows && !shown.length && <p className="muted">Không có dòng NCC nào để trình. Cập nhật ở màn NCC theo Phòng ban trước.</p>}
          {shown.length > 0 && (
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Chọn</th><th>Nhóm dịch vụ</th><th>Nhà cung cấp</th><th>Chi tiết dịch vụ</th><th>Đánh giá</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.entryId}>
                      <td><input type="checkbox" aria-label={r.supplierName} checked={picked.has(r.entryId)} onChange={() => toggle(r.entryId)} /></td>
                      <td className="wrap">{r.serviceType || '-'}</td>
                      <td className="wrap">{r.supplierName}{notApproved(r.supplierStatus) && <small className="neg"> Chưa duyệt hồ sơ</small>}</td>
                      <td className="wrap">{r.serviceDetail}</td>
                      <td>{r.rank ? `${r.rank} · ${r.score}` : 'Chưa đánh giá'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="full"><Alerts error={error} /></div>
        <div className="full form-actions">
          <button type="button" className="outline" onClick={onClose}>Đóng</button>
          <button type="submit" disabled={busy || !picked.size} data-why={picked.size ? 'Đang xử lý, vui lòng chờ.' : 'Chọn ít nhất một dòng NCC.'}>Gửi rà soát</button>
        </div>
      </form>
    </Modal>
  );
}

function SubmissionDrawer({ row, onClose, onDone }) {
  const [error, setError] = useState('');

  const decide = async (decision) => {
    let comment = null;
    if (decision === 'RETURN') {
      comment = await askText(`Lý do trả lại danh sách của ${row.division}`);
      if (comment === null) return;
    } else if (!(await ask(`Duyệt danh sách NCC của ${row.division}?`))) return;
    try {
      await api(`/supplier-list/submissions/${row.id}/decision`, { method: 'POST', body: { decision, comment } });
      onDone(decision === 'RETURN' ? 'Đã trả lại Phòng ban.' : 'Đã duyệt bước rà soát.');
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (item) => {
    const reason = await askText(`Lý do loại ${item.supplierName} khỏi danh sách`);
    if (reason === null) return;
    try {
      await api(`/supplier-list/items/${item.id}/remove`, { method: 'POST', body: { reason } });
      onDone(`Đã loại ${item.supplierName} khỏi danh sách năm ${row.year}.`);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Modal title={`${row.division} · ${KIND[row.kind]} ${row.year}`} wide drawer onClose={onClose}>
      <p>Người lập: {row.createdByName} · <Badge status={row.status} /></p>
      {row.reason && <p>Lý do trình: {row.reason}</p>}
      {row.decisionComment && <div className="alert warn">{row.decisionComment}</div>}
      <DataTable
        columns={row.status === 'APPROVED' ? [...itemColumns, removedColumn] : itemColumns}
        rows={row.items}
        exportName={`danh-sach-ncc-${row.division}`}
        actions={row.canRemove ? (i) => !i.removedAt && <button type="button" className="outline" onClick={() => remove(i)}>Loại</button> : undefined}
      />
      <FlowMap type="supplier_list" url={`/supplier-list/submissions/${row.id}/route`} reloadKey={`${row.status}-${row.stepName}`} />
      <Alerts error={error} />
      {row.canDecide && (
        <div className="form-actions">
          <button type="button" className="danger" onClick={() => decide('RETURN')}>Trả lại</button>
          <button type="button" onClick={() => decide('APPROVE')}>Duyệt</button>
        </div>
      )}
    </Modal>
  );
}

function Package({ pack, year, onDone, onError }) {
  const vote = async (agree) => {
    let comment = null;
    if (!agree) {
      comment = await askText('Lý do không đồng ý với danh sách');
      if (comment === null) return;
    } else if (!(await ask('Duyệt toàn bộ danh sách trong gói? Phiếu đã gửi không đổi được.'))) return;
    try {
      const r = await api(`/supplier-list/packages/${pack.id}/vote`, { method: 'POST', body: { agree, comment } });
      onDone(r.result === 'APPROVED' ? 'Gói đã được Ban mua sắm thông qua.' : r.result === 'REJECTED' ? 'Gói không được thông qua, danh sách trả về Phòng ban.' : 'Đã ghi phiếu của bạn.');
    } catch (e) {
      onError(e.message);
    }
  };
  const cancel = async () => {
    const reason = await askText('Lý do rút gói đang biểu quyết');
    if (reason === null) return;
    try {
      await api(`/supplier-list/packages/${pack.id}/cancel`, { method: 'POST', body: { reason } });
      onDone('Đã rút gói, danh sách trở về trạng thái rà soát xong.');
    } catch (e) {
      onError(e.message);
    }
  };
  const rows = pack.submissions.flatMap((s) => s.items.map((i) => ({ ...i, division: s.division, kind: KIND[s.kind], reason: s.reason || '-' })));
  const columns = [{ key: 'division', label: 'Phòng ban' }, { key: 'kind', label: 'Loại trình' }, ...itemColumns];
  const reasons = pack.submissions.filter((s) => s.reason);

  return (
    <section className="card">
      <div className="page-head">
        <div>
          <h3>Gói trình Ban mua sắm số {pack.id} <Badge status={pack.status} /></h3>
          <small>Đồng ý {pack.yes}/{pack.members.length}, không đồng ý {pack.no}. Cần {pack.need} phiếu đồng ý. Trình ngày {showDate(pack.createdAt)}.</small>
        </div>
        <div className="head-actions">
          {pack.canCancel && <button type="button" className="outline" onClick={cancel}>Rút gói</button>}
          {pack.canVote && <button type="button" className="danger" onClick={() => vote(false)}>Không đồng ý</button>}
          {pack.canVote && <button type="button" onClick={() => vote(true)}>Đồng ý</button>}
        </div>
      </div>
      <ul>
        {pack.members.map((m) => (
          <li key={m.userId}>
            {m.name}: <b className={m.agree === false ? 'neg' : ''}>{m.agree === null ? 'Chưa biểu quyết' : m.agree ? 'Đồng ý' : 'Không đồng ý'}</b>
            {m.comment && <span> · {m.comment}</span>}
          </li>
        ))}
      </ul>
      {reasons.map((s) => <p key={s.id}>{s.division}, lý do bổ sung: {s.reason}</p>)}
      {pack.status === 'VOTING'
        ? <DataTable columns={columns} rows={rows} exportName={`goi-ncc-${year}`} />
        : <details><summary>Xem danh sách trong gói ({rows.length} dòng)</summary><DataTable columns={columns} rows={rows} exportName={`goi-ncc-${year}`} /></details>}
    </section>
  );
}

export default function SupplierAnnualList() {
  const { can } = useAuth();
  const [year, setYear] = useState('');
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback((wanted) => {
    api(`/supplier-list${wanted ? `?year=${wanted}` : ''}`)
      .then((d) => { setData(d); setYear(d.year || ''); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const done = (text, newYear) => {
    setModal(null);
    setOpenId(null);
    setError('');
    setMsg(text);
    load(newYear || year);
  };

  const send = async () => {
    const ready = data.submissions.filter((s) => s.status === 'REVIEWED').map((s) => s.division);
    if (!(await ask(`Lập gói trình Ban mua sắm gồm: ${ready.join(', ')}?`))) return;
    try {
      await api('/supplier-list/packages', { method: 'POST', body: { year: data.year } });
      done('Đã trình Ban mua sắm biểu quyết.');
    } catch (e) {
      setError(e.message);
    }
  };

  if (!data) return error ? <Alerts error={error} /> : <Skeleton />;

  const cycle = data.cycles.find((c) => c.year === data.year);
  const opened = data.submissions.find((s) => s.id === openId);
  const reviewed = data.submissions.filter((s) => s.status === 'REVIEWED').length;
  const voting = data.packages.some((p) => p.status === 'VOTING');
  const sendBlocked = !reviewed ? 'Chưa có danh sách nào rà soát xong.'
    : voting ? 'Đang có một gói chờ Ban mua sắm biểu quyết.'
      : data.committeeSize < data.minMembers ? `Ban mua sắm cần ít nhất ${data.minMembers} thành viên, hiện có ${data.committeeSize}.` : '';
  // Phòng ban chưa gửi danh sách năm, để người tổng hợp đôn đốc.
  const missing = data.canPackage
    ? data.divisions.filter((d) => !data.submissions.some((s) => s.division === d.code && s.kind === 'ANNUAL')).map((d) => d.code)
    : [];

  const columns = [
    { key: 'division', label: 'Phòng ban' },
    { key: 'kind', label: 'Loại trình', value: (s) => KIND[s.kind] },
    { key: 'items', label: 'Số dòng NCC', num: true, value: (s) => s.items.length },
    { key: 'status', label: 'Trạng thái', render: (s) => <Badge status={s.status} /> },
    { key: 'stepName', label: 'Đang chờ bước', value: (s) => s.stepName || '-', wrap: true },
    { key: 'createdByName', label: 'Người lập' },
    { key: 'createdAt', label: 'Ngày gửi', value: (s) => showDate(s.createdAt) },
  ];

  return (
    <>
      <PageHead title="Duyệt danh sách NCC năm" note={cycle && `Năm ${data.year}, hạn Phòng ban nộp ${showDate(cycle.deadline)}. Ban mua sắm thông qua khi trên 50% thành viên đồng ý.`}>
        {data.cycles.length > 0 && (
          <select aria-label="Năm" value={year} onChange={(e) => { setMsg(''); load(e.target.value); }}>
            {data.cycles.map((c) => <option key={c.year} value={c.year}>Năm {c.year}</option>)}
          </select>
        )}
        {data.canPackage && <button type="button" className="outline" onClick={() => setModal('cycle')}>Mở kỳ, đổi hạn</button>}
        {data.canPackage && cycle && <button type="button" className="outline" disabled={!!sendBlocked} data-why={sendBlocked} onClick={send}>Trình Ban mua sắm ({reviewed})</button>}
        {can('supplier_list.manage') && cycle && data.writeDivisions.length > 0 && <button type="button" onClick={() => setModal('submit')}>Trình danh sách</button>}
      </PageHead>
      <Alerts error={error} msg={msg} />
      {!cycle && <div className="card"><p className="muted">Chưa mở kỳ duyệt danh sách NCC. Đơn vị mua sắm hoặc FAD mở kỳ trước khi Phòng ban trình.</p></div>}
      {cycle && (
        <>
          {data.packages.map((p) => <Package key={p.id} pack={p} year={data.year} onDone={done} onError={setError} />)}
          {missing.length > 0 && <p className="muted">Chưa gửi danh sách năm: {missing.join(', ')}.</p>}
          <DataTable
            columns={columns}
            rows={data.submissions}
            exportName={`ky-duyet-ncc-${data.year}`}
            empty="Chưa có Phòng ban nào trình danh sách."
            actions={(s) => <button type="button" className="outline" onClick={() => setOpenId(s.id)}>{s.canDecide ? 'Rà soát' : 'Xem'}</button>}
          />
        </>
      )}
      {modal === 'cycle' && <CycleModal year={data.year} onClose={() => setModal(null)} onDone={done} />}
      {modal === 'submit' && <SubmitModal data={data} onClose={() => setModal(null)} onDone={done} />}
      {opened && <SubmissionDrawer row={opened} onClose={() => setOpenId(null)} onDone={done} />}
    </>
  );
}
