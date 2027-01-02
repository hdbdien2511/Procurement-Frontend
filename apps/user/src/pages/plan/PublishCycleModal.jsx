import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { ask, askText } from '../../dialog';
import { Badge } from '../../status';
import { Alerts, Modal, Skeleton } from '../../ui';
import DivisionDetail from './DivisionDetail';
import People from './People';

const released = (d) => d.planId && !d.fadDraft;

// Chọn Khối, Phòng ban rồi tạo bản nháp hoặc trình phát hành. Một người FAD khác duyệt thì mới phát hành.
export default function PublishCycleModal({ cycle, onClose, onDone }) {
  const { user } = useAuth();
  const request = cycle.publishRequest;
  const mine = request?.by === user.id;
  const [list, setList] = useState(null);
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState(null);
  // Người duyệt thấy luôn số của Phòng ban đầu tiên trong yêu cầu.
  const [detail, setDetail] = useState(() => (request && !mine ? request.divisions[0] : null));

  const load = useCallback(() => {
    api(`/budget-cycles/${cycle.id}/divisions`).then(setList).catch((e) => setError(e.message));
  }, [cycle.id]);
  useEffect(load, [load]);
  useEffect(() => {
    api(`/budget-cycles/${cycle.id}/people`).then(setPeople).catch((e) => setError(e.message));
  }, [cycle.id, request]);

  const open = (list || []).filter((d) => !released(d));
  const groups = [...new Set((list || []).map((d) => d.groupName || ''))];
  const toggle = (codes, on) => setPicked(on ? [...new Set([...picked, ...codes])] : picked.filter((c) => !codes.includes(c)));
  const allOn = (items) => items.length > 0 && items.every((d) => picked.includes(d.code));

  const run = async (path, body, message) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const r = await api(`/budget-cycles/${cycle.id}/${path}`, { method: 'POST', body });
      setPicked([]);
      load();
      const text = message(r);
      setMsg(text);
      onDone(text);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Luồng đã gỡ bước phê duyệt phát hành thì phát hành ngay.
  const direct = picked.length > 0 && picked.every((code) => list?.find((d) => d.code === code)?.direct);
  const draft = () => run('draft', { divisions: picked }, (r) => `Đã tạo ${r.created} bản nháp.`);
  const submit = async () => {
    const question = direct ? `Phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?` : `Trình phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?`;
    if (!await ask(question)) return;
    await run('publish', { divisions: picked }, (r) => (r.requested ? `Đã trình phát hành ${r.requested} Phòng ban, chờ người FAD khác duyệt.` : `Đã phát hành ${r.created} phiếu.`));
  };
  const approve = async () => {
    if (!await ask(`Phát hành ngân sách năm ${cycle.year} cho ${request.divisions.length} Phòng ban?`)) return;
    await run('publish/approve', {}, (r) => `Đã phát hành ${r.created} phiếu.`);
  };
  const sendBack = async () => {
    const reason = await askText('Lý do trả lại');
    if (reason === null) return;
    await run('publish/reject', { reason }, () => 'Đã trả lại yêu cầu phát hành.');
  };
  const withdraw = async () => {
    if (!await ask('Rút lại yêu cầu phát hành?')) return;
    await run('publish/reject', {}, () => 'Đã rút lại yêu cầu phát hành.');
  };

  return (
    <Modal title={`Phát hành ngân sách năm ${cycle.year}`} wide onClose={onClose}>
      <p className="muted">Chọn Khối hoặc Phòng ban. Bản nháp chỉ FAD thấy: mở phiếu để điền số trước, sau đó phát hành.</p>
      <Alerts error={error} msg={msg} />
      {request && (
        <div className="alert warn">
          {`Chờ duyệt phát hành ${request.divisions.length} Phòng ban, do ${request.byName} trình lúc ${new Date(request.at).toLocaleString('vi-VN')}.`}
          {' '}{mine ? 'Bạn không tự duyệt được. Chờ người bên dưới duyệt.' : 'Xem số từng Phòng ban bên dưới rồi duyệt hoặc trả lại.'}
        </div>
      )}
      <p className="task-who"><span>{request ? 'Người duyệt:' : 'Người sẽ duyệt:'}</span> <People names={people?.approvers.map((p) => p.name)} /></p>
      {!list ? <Skeleton /> : (
        <>
          <label className="inline">
            <input type="checkbox" checked={allOn(open)} disabled={Boolean(request) || !open.length} onChange={(e) => toggle(open.map((d) => d.code), e.target.checked)} /> Chọn tất cả
          </label>
          <div className="table-scroll tall">
            <table>
              <thead><tr><th>Phòng ban</th><th>Người nhận phiếu</th><th>Tình trạng</th><th className="num">{`Thực chi ${cycle.year - 1}`}</th><th className="num">{`Dự kiến ${cycle.year}`}</th><th>Thao tác</th></tr></thead>
              {groups.map((group) => {
                const items = list.filter((d) => (d.groupName || '') === group);
                const free = items.filter((d) => !released(d));
                return (
                  <tbody key={group}>
                    <tr>
                      <td colSpan={6}>
                        <label className="inline">
                          <input type="checkbox" checked={allOn(free)} disabled={Boolean(request) || !free.length} onChange={(e) => toggle(free.map((d) => d.code), e.target.checked)} />
                          <strong>{group || 'Chưa gán Khối'}</strong>
                        </label>
                      </td>
                    </tr>
                    {items.map((d) => (
                      <Fragment key={d.code}>
                      <tr>
                        <td>
                          <label className="inline">
                            <input type="checkbox" checked={request ? request.divisions.includes(d.code) : picked.includes(d.code)} disabled={Boolean(request) || released(d)} onChange={(e) => toggle([d.code], e.target.checked)} />
                            {d.code} - {d.name}
                          </label>
                        </td>
                        <td><People names={d.receivers} empty="Chưa có người nhận" /></td>
                        <td>{!d.planId ? 'Chưa có phiếu' : d.fadDraft ? 'Bản nháp FAD' : <><Badge status={d.status} /> Đã phát hành</>}</td>
                        <td className="num">{money(d.actual)}</td>
                        <td className="num">{d.planId ? money(d.total) : '-'}</td>
                        <td className="row-actions">
                          <button type="button" className="outline" aria-expanded={detail === d.code} onClick={() => setDetail(detail === d.code ? null : d.code)}>{detail === d.code ? 'Ẩn chi tiết' : 'Xem chi tiết'}</button>
                          {d.planId && <Link to={`/plans/${d.planId}`}>Mở phiếu</Link>}
                        </td>
                      </tr>
                      {detail === d.code && <tr><td colSpan={6}><DivisionDetail cycle={cycle} code={d.code} /></td></tr>}
                      </Fragment>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
          {!list.length && <p className="muted">Chưa Phòng ban nào bật Lập ngân sách. Bật ở màn Phòng ban.</p>}
        </>
      )}
      <div className="form-actions">
        <button type="button" className="outline" onClick={onClose}>Đóng</button>
        {!request && (
          <>
            <button type="button" className="outline" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void draft()}>Tạo bản nháp</button>
            <button type="button" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void submit()}>{direct ? 'Phát hành' : 'Trình phát hành'}</button>
          </>
        )}
        {request && mine && <button type="button" className="outline" disabled={busy} data-why="Đang xử lý." onClick={() => void withdraw()}>Rút lại</button>}
        {request && !mine && (
          <>
            <button type="button" className="danger" disabled={busy} data-why="Đang xử lý." onClick={() => void sendBack()}>Trả lại</button>
            <button type="button" disabled={busy} data-why="Đang xử lý." onClick={() => void approve()}>Duyệt phát hành</button>
          </>
        )}
      </div>
    </Modal>
  );
}
