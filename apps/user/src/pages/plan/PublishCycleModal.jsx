import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { ask, askText } from '../../dialog';
import { Badge } from '../../status';
import { Alerts, Modal, Skeleton } from '../../ui';
import { ForecastNote, forecastState } from './CycleTasks';
import People from './People';
import PlanLink from './PlanLink';

const released = (d) => d.planId && !d.fadDraft;
export const ready = (d) => !released(d) && Boolean(d.forecast) && !d.forecast.problem;

// Chọn Khối, Phòng ban đã đủ forecast rồi trình phát hành. Một người FAD khác duyệt thì mới phát hành.
export default function PublishCycleModal({ cycle, onClose, onForecast, onDone, refresh }) {
  const { user } = useAuth();
  const request = cycle.publishRequest;
  const mine = request?.by === user.id;
  const [list, setList] = useState(null);
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState(null);

  const load = useCallback(() => {
    api(`/budget-cycles/${cycle.id}/divisions`).then(setList).catch((e) => setError(e.message));
  }, [cycle.id]);
  useEffect(load, [load, refresh]);
  useEffect(() => {
    api(`/budget-cycles/${cycle.id}/people`).then(setPeople).catch((e) => setError(e.message));
  }, [cycle.id, request]);

  const open = (list || []).filter(ready);
  const chosen = (list || []).filter((d) => (request ? request.divisions.includes(d.code) : picked.includes(d.code)));
  const totalOf = (field) => chosen.reduce((s, d) => s + (d.forecast?.[field] || 0), 0);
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
  const submit = async () => {
    const question = direct ? `Phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?` : `Trình phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?`;
    if (!await ask(question)) return;
    await run('publish', { divisions: picked }, (r) => (r.requested ? `Đã trình phát hành ${r.requested} Phòng ban, chờ người FAD khác duyệt.` : `Đã phát hành ${r.created} phiếu.`));
  };
  const approve = async () => {
    const rows = list.filter((d) => request.divisions.includes(d.code));
    const total = money(rows.reduce((s, d) => s + (d.forecast?.total || 0), 0));
    const receivers = [...new Set(rows.flatMap((d) => d.receivers))].join(', ') || '-';
    if (!await ask(`Phát hành ngân sách năm ${cycle.year} cho ${request.divisions.join(', ')}? Tổng forecast ${total} VND. Mail gửi tới: ${receivers}.`)) return;
    await run('publish/approve', {}, (r) => `Đã phát hành ${r.created} phiếu.`);
  };
  const sendBack = async () => {
    const reason = await askText('Lý do trả lại');
    if (reason === null) return;
    await run('publish/reject', { reason }, () => 'Đã trả lại yêu cầu phát hành.');
  };
  const decide = async (division, decision) => {
    const reason = await askText(decision === 'RETURNED' ? `Lý do trả lại ${division}` : `Lý do loại ${division} khỏi đợt phát hành này`);
    if (reason === null) return;
    await run('publish/decide', { division, decision, reason }, () => (decision === 'RETURNED' ? `Đã trả lại ${division}.` : `Đã loại ${division} khỏi đợt.`));
  };
  const withdraw = async () => {
    if (!await ask('Rút lại yêu cầu phát hành?')) return;
    await run('publish/reject', {}, () => 'Đã rút lại yêu cầu phát hành.');
  };

  return (
    <Modal title={`Phát hành ngân sách năm ${cycle.year}`} wide onClose={onClose}>
      <p className="muted">Chỉ chọn được Phòng ban đã đủ forecast. Số phát hành cho Phòng ban đúng bằng số forecast.</p>
      <Alerts error={error} msg={msg} />
      {request && (
        <div className="alert warn">
          {`Chờ duyệt phát hành ${request.divisions.length} Phòng ban, do ${request.byName} trình lúc ${new Date(request.at).toLocaleString('vi-VN')}.`}
          {' '}{mine ? 'Bạn không tự duyệt được. Chờ người bên dưới duyệt.' : 'Xem forecast từng Phòng ban, chỉnh nếu cần, rồi duyệt, trả lại hoặc loại Phòng ban.'}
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
              <thead><tr><th>Phòng ban</th><th>Người nhận phiếu</th><th>Tình trạng</th><th className="num">{`Ước cả năm ${cycle.year - 1}`}</th><th className="num">{`Forecast ${cycle.year}`}</th><th>Thao tác</th></tr></thead>
              {groups.map((group) => {
                const items = list.filter((d) => (d.groupName || '') === group);
                const free = items.filter(ready);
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
                      <tr key={d.code}>
                        <td>
                          <label className="inline">
                            <input type="checkbox" checked={request ? request.divisions.includes(d.code) : picked.includes(d.code)} disabled={Boolean(request) || !ready(d)} onChange={(e) => toggle([d.code], e.target.checked)} />
                            {d.code} - {d.name}
                          </label>
                        </td>
                        <td><People names={d.receivers} empty="Chưa có người nhận" /></td>
                        <td>{released(d) ? <><Badge status={d.status} /> Đã phát hành</> : <><span className={`badge ${forecastState(d)[0]}`}>{forecastState(d)[1]}</span><ForecastNote d={d} /></>}</td>
                        <td className="num">{d.forecast ? money(d.forecast.estimate) : '-'}</td>
                        <td className="num">{d.forecast ? money(d.forecast.total) : '-'}</td>
                        <td className="row-actions">
                          <button type="button" className="outline" onClick={() => onForecast(d.code)}>{d.forecast || released(d) ? 'Xem forecast' : 'Lập forecast'}</button>
                          {request && !mine && request.divisions.includes(d.code) && (
                            <>
                              <button type="button" className="danger" disabled={busy} data-why="Đang xử lý." onClick={() => void decide(d.code, 'RETURNED')}>Trả lại</button>
                              <button type="button" className="danger" disabled={busy} data-why="Đang xử lý." onClick={() => void decide(d.code, 'REJECTED')}>Loại Phòng ban</button>
                            </>
                          )}
                          {released(d) && <PlanLink to={`/plans/${d.planId}`} back={`/budget-cycles?year=${cycle.year}&do=publish`}>Mở phiếu</PlanLink>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
          {chosen.length > 0 && <p><b>{`Cộng ${chosen.length} Phòng ban: ước cả năm ${cycle.year - 1} là ${money(totalOf('estimate'))} VND, forecast ${cycle.year} là ${money(totalOf('total'))} VND.`}</b></p>}
          {!list.length && <p className="muted">Chưa Phòng ban nào bật Lập ngân sách. Bật ở màn Phòng ban.</p>}
        </>
      )}
      <div className="form-actions">
        <button type="button" className="outline" onClick={onClose}>Đóng</button>
        {!request && (
          <>
            <button type="button" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban đã đủ forecast." onClick={() => void submit()}>{direct ? 'Phát hành' : 'Trình phát hành'}</button>
          </>
        )}
        {request && mine && <button type="button" className="outline" disabled={busy} data-why="Đang xử lý." onClick={() => void withdraw()}>Rút lại</button>}
        {request && !mine && (
          <>
            <button type="button" className="danger" disabled={busy} data-why="Đang xử lý." onClick={() => void sendBack()}>Trả lại tất cả</button>
            <button type="button" disabled={busy} data-why="Đang xử lý." onClick={() => void approve()}>Duyệt phát hành</button>
          </>
        )}
      </div>
    </Modal>
  );
}
