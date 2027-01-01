import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { ask, askText } from '../../dialog';
import { Badge } from '../../status';
import { Alerts, Modal, Skeleton } from '../../ui';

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

  const load = useCallback(() => {
    api(`/budget-cycles/${cycle.id}/divisions`).then(setList).catch((e) => setError(e.message));
  }, [cycle.id]);
  useEffect(load, [load]);

  const open = (list || []).filter((d) => !released(d));
  const groups = [...new Set((list || []).map((d) => d.groupName || ''))];
  // Mọi Phòng ban đã tự lập phiếu trước khi phát hành: chỉ còn việc mở kỳ.
  const openOnly = cycle.status === 'DRAFT' && Boolean(list?.some((d) => d.planId)) && !open.length;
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

  const draft = () => run('draft', { divisions: picked }, (r) => `Đã tạo ${r.created} bản nháp.`);
  const submit = async () => {
    if (!await ask(`Trình phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?`)) return;
    await run('publish', { divisions: picked }, (r) => `Đã trình phát hành ${r.requested} Phòng ban, chờ người FAD khác duyệt.`);
  };
  const submitOpen = async () => {
    if (!await ask(`Trình mở kỳ ngân sách năm ${cycle.year}? Phiếu các Phòng ban đã lập giữ nguyên.`)) return;
    await run('publish', {}, () => 'Đã trình mở kỳ, chờ người FAD khác duyệt.');
  };
  const approve = async () => {
    const question = request.openOnly
      ? `Mở kỳ ngân sách năm ${cycle.year}? Phiếu các Phòng ban đã lập giữ nguyên.`
      : `Phát hành ngân sách năm ${cycle.year} cho ${request.divisions.length} Phòng ban?`;
    if (!await ask(question)) return;
    await run('publish/approve', { requestedAt: request.at }, (r) => (request.openOnly ? 'Đã mở kỳ.' : `Đã phát hành ${r.created} phiếu.`));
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
          {request.openOnly
            ? `Chờ duyệt mở kỳ, do ${request.byName} trình lúc ${new Date(request.at).toLocaleString('vi-VN')}.`
            : `Chờ duyệt phát hành ${request.divisions.length} Phòng ban, do ${request.byName} trình lúc ${new Date(request.at).toLocaleString('vi-VN')}.`}
          {' '}{mine ? 'Cần một người FAD khác duyệt.' : 'Mở phiếu xem số rồi duyệt hoặc trả lại.'}
        </div>
      )}
      {!list ? <Skeleton /> : (
        <>
          <label className="inline">
            <input type="checkbox" checked={allOn(open)} disabled={Boolean(request) || !open.length} onChange={(e) => toggle(open.map((d) => d.code), e.target.checked)} /> Chọn tất cả
          </label>
          <div className="table-scroll tall">
            <table>
              <thead><tr><th>Phòng ban</th><th>Tình trạng</th><th className="num">Số dòng</th><th /></tr></thead>
              {groups.map((group) => {
                const items = list.filter((d) => (d.groupName || '') === group);
                const free = items.filter((d) => !released(d));
                return (
                  <tbody key={group}>
                    <tr>
                      <td colSpan={4}>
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
                            <input type="checkbox" checked={request ? request.divisions.includes(d.code) : picked.includes(d.code)} disabled={Boolean(request) || released(d)} onChange={(e) => toggle([d.code], e.target.checked)} />
                            {d.code} - {d.name}
                          </label>
                        </td>
                        <td>{!d.planId ? 'Chưa có phiếu' : d.fadDraft ? 'Bản nháp FAD' : <><Badge status={d.status} /> Đã phát hành</>}</td>
                        <td className="num">{d.planId ? d.lineCount : '-'}</td>
                        <td>{d.planId && <Link to={`/plans/${d.planId}`}>Mở phiếu</Link>}</td>
                      </tr>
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
        {!request && openOnly && <button type="button" disabled={busy} data-why="Đang xử lý." onClick={() => void submitOpen()}>Trình mở kỳ</button>}
        {!request && !openOnly && (
          <>
            <button type="button" className="outline" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void draft()}>Tạo bản nháp</button>
            <button type="button" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void submit()}>Trình phát hành</button>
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
