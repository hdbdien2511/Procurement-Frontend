import { useState } from 'react';
import { api } from '../../api';
import { CHANNEL_LABEL, dateTime, useSubmit } from '../../review';
import { Alerts } from '../../ui';

const STATE = { OPEN: ['PENDING', 'Cần xử lý'], RESOLVED: ['APPROVED', 'Đã xử lý'], NOTE: ['DRAFT', 'Tham khảo'] };

// Ô viết mới hoặc trả lời. Trả lời theo quyền xem của chuỗi nên không chọn lại.
function Composer({ item, isRequester, parent, onDone }) {
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState('INTERNAL');
  const [status, setStatus] = useState('OPEN');
  const [mentions, setMentions] = useState([]);
  const { busy, error, submit } = useSubmit();
  const shared = parent ? parent.visibility === 'SHARED' : isRequester || visibility === 'SHARED';
  const people = (item.mentionable || []).filter((p) => shared || p.id !== item.requesterId);
  const picked = mentions.filter((id) => people.some((p) => p.id === id));
  const send = (e) => {
    e.preventDefault();
    void submit(async () => {
      await api(`/review/cases/${item.id}/comments`, {
        method: 'POST',
        body: {
          body: body.trim(), mentions: picked, parentId: parent?.id ?? null,
          visibility: shared ? 'SHARED' : 'INTERNAL', status: parent ? 'NOTE' : status,
        },
      });
      setBody('');
      setMentions([]);
      onDone(parent ? 'Đã trả lời.' : 'Đã gửi góp ý.');
    });
  };
  return (
    <form className="form-grid" onSubmit={send}>
      <label className="full">{parent ? 'Trả lời' : 'Góp ý mới'}<textarea rows={parent ? 2 : 3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      {!parent && (
        <label>Loại trao đổi
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="OPEN">Cần xử lý (chặn trình duyệt)</option>
            <option value="NOTE">Tham khảo</option>
          </select>
        </label>
      )}
      {!parent && !isRequester && (
        <label>Người được xem
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="INTERNAL">Nội bộ (người đề xuất không thấy)</option>
            <option value="SHARED">Chia sẻ với người đề xuất</option>
          </select>
        </label>
      )}
      <label className="full">Nhắc người
        <select value="" onChange={(e) => e.target.value && setMentions([...picked, Number(e.target.value)])}>
          <option value="">-- chọn người cần nhắc --</option>
          {people.filter((p) => !picked.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
        </select>
      </label>
      {picked.length > 0 && (
        <div className="full checks">
          {people.filter((p) => picked.includes(p.id)).map((p) => (
            <button type="button" key={p.id} className="check on" title="Bỏ nhắc" onClick={() => setMentions(picked.filter((id) => id !== p.id))}>{`@${p.fullName}`}</button>
          ))}
        </div>
      )}
      <div className="full"><Alerts error={error} /></div>
      <div className="full form-actions"><button type="submit" disabled={busy || !body.trim()} data-why="Nhập nội dung góp ý.">{parent ? 'Gửi trả lời' : 'Gửi góp ý'}</button></div>
    </form>
  );
}

function Message({ m, children }) {
  return (
    <>
      <b>{m.authorName}</b> <span className={`badge ${m.visibility === 'SHARED' ? 'NEW' : 'PENDING'}`}>{m.visibility === 'SHARED' ? 'Đã chia sẻ' : 'Nội bộ'}</span>
      {m.kind === 'SUMMARY' && <span className="badge DRAFT">Tóm tắt khi nộp</span>}
      {children}
      <small>{CHANNEL_LABEL[m.channel] || m.channel} · {dateTime(m.createdAt)}</small>
      <div className="pre">{m.body}</div>
      {m.mentionNames?.length > 0 && <small>{`Nhắc: ${m.mentionNames.join(', ')}`}</small>}
    </>
  );
}

export default function Discussion({ item, isRequester, onChanged }) {
  const [replyTo, setReplyTo] = useState(null);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [error, setError] = useState('');
  const can = item.can?.comment;
  const threads = item.messages.filter((m) => !m.parentId);
  const openCount = threads.filter((m) => m.status === 'OPEN').length;
  const shown = onlyOpen ? threads.filter((m) => m.status === 'OPEN') : threads;
  const done = (ok) => { setReplyTo(null); setError(''); onChanged(ok); };
  const setStatus = async (m, status) => {
    setError('');
    try {
      await api(`/review/cases/${item.id}/comments/${m.id}/status`, { method: 'POST', body: { status } });
      done(status === 'RESOLVED' ? 'Đã đóng chuỗi trao đổi.' : 'Đã mở lại chuỗi trao đổi.');
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <section className="card" id="discussion">
      <h3>Trao đổi và nhật ký rà soát</h3>
      <div className="talk">
        {openCount > 0 && (
          <div className="checks">
            <button type="button" className={`check ${onlyOpen ? 'on' : ''}`} aria-pressed={onlyOpen} onClick={() => setOnlyOpen(!onlyOpen)}>{`Chỉ xem còn mở (${openCount})`}</button>
          </div>
        )}
        <Alerts error={error} />
        {!shown.length && <p className="muted">Chưa có trao đổi.</p>}
        <ol className="timeline">
          {shown.map((m) => {
            const [badge, label] = STATE[m.status];
            return (
              <li key={m.id} className={m.visibility === 'SHARED' ? 'shared' : 'internal'}>
                <Message m={m}>{m.status !== 'NOTE' && <span className={`badge ${badge}`}>{label}</span>}</Message>
                {m.status === 'RESOLVED' && m.resolvedByName && <small>{`Đóng bởi ${m.resolvedByName}`}</small>}
                {item.messages.filter((r) => r.parentId === m.id).map((r) => <div key={r.id} className="reply"><Message m={r} /></div>)}
                {can && (
                  <span className="row-actions">
                    <button type="button" className="link-btn" onClick={() => setReplyTo(replyTo === m.id ? null : m.id)}>Trả lời</button>
                    {m.canResolve && <button type="button" className="link-btn" onClick={() => void setStatus(m, m.status === 'OPEN' ? 'RESOLVED' : 'OPEN')}>{m.status === 'OPEN' ? 'Đánh dấu đã xử lý' : 'Mở lại'}</button>}
                  </span>
                )}
                {replyTo === m.id && <Composer item={item} isRequester={isRequester} parent={m} onDone={done} />}
              </li>
            );
          })}
        </ol>
        {can && <Composer item={item} isRequester={isRequester} onDone={done} />}
      </div>
    </section>
  );
}
