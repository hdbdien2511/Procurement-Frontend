import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { ask } from '../../dialog';
import { Badge } from '../../status';
import { Alerts, Modal, Skeleton } from '../../ui';

const released = (d) => d.planId && !d.fadDraft;

// Chọn Khối, Phòng ban rồi tạo bản nháp cho FAD hoặc phát hành cho đơn vị.
export default function PublishCycleModal({ cycle, onClose, onDone }) {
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
  const toggle = (codes, on) => setPicked(on ? [...new Set([...picked, ...codes])] : picked.filter((c) => !codes.includes(c)));
  const allOn = (items) => items.length > 0 && items.every((d) => picked.includes(d.code));

  const run = async (action) => {
    if (action === 'publish' && !await ask(`Phát hành ngân sách năm ${cycle.year} cho ${picked.length} Phòng ban?`)) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const r = await api(`/budget-cycles/${cycle.id}/${action}`, { method: 'POST', body: { divisions: picked } });
      setPicked([]);
      load();
      const text = action === 'publish' ? `Đã phát hành ${r.created} phiếu.` : `Đã tạo ${r.created} bản nháp.`;
      setMsg(text);
      onDone(text);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Phát hành ngân sách năm ${cycle.year}`} wide onClose={onClose}>
      <p className="muted">Chọn Khối hoặc Phòng ban. Bản nháp chỉ FAD thấy: mở phiếu để điền số trước, sau đó phát hành.</p>
      <Alerts error={error} msg={msg} />
      {!list ? <Skeleton /> : (
        <>
          <label className="inline">
            <input type="checkbox" checked={allOn(open)} disabled={!open.length} onChange={(e) => toggle(open.map((d) => d.code), e.target.checked)} /> Chọn tất cả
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
                          <input type="checkbox" checked={allOn(free)} disabled={!free.length} onChange={(e) => toggle(free.map((d) => d.code), e.target.checked)} />
                          <strong>{group || 'Chưa gán Khối'}</strong>
                        </label>
                      </td>
                    </tr>
                    {items.map((d) => (
                      <tr key={d.code}>
                        <td>
                          <label className="inline">
                            <input type="checkbox" checked={picked.includes(d.code)} disabled={released(d)} onChange={(e) => toggle([d.code], e.target.checked)} />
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
        <button type="button" className="outline" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void run('draft')}>Tạo bản nháp</button>
        <button type="button" disabled={busy || !picked.length} data-why="Chọn ít nhất một Phòng ban." onClick={() => void run('publish')}>Phát hành</button>
      </div>
    </Modal>
  );
}
