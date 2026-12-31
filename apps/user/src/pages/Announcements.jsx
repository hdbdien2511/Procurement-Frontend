import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Alerts, DataTable, Modal, PageHead, Req } from '../ui';
import { ask } from '../dialog';

const EMPTY = { id: null, title: '', body: '', level: 'INFO', active: true };
const LEVEL = { INFO: 'Thông tin', WARNING: 'Cảnh báo' };

export default function Announcements() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const close = useCallback(() => setForm(null), []);

  const load = useCallback(() => {
    api('/announcements').then(setRows).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      setForm(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const save = (e) => {
    e.preventDefault();
    const { id, title, body, level, active } = form;
    void run(() => api(id ? `/announcements/${id}` : '/announcements', { method: id ? 'PUT' : 'POST', body: { title, body, level, active } }), 'Đã lưu thông báo.');
  };

  const remove = async (r) => {
    if (await ask(`Xóa thông báo "${r.title}"?`)) void run(() => api(`/announcements/${r.id}`, { method: 'DELETE' }), 'Đã xóa.');
  };

  const columns = [
    { key: 'title', label: 'Tiêu đề' },
    { key: 'body', label: 'Nội dung' },
    { key: 'level', label: 'Loại', value: (r) => LEVEL[r.level] },
    { key: 'active', label: 'Hiển thị', value: (r) => (r.active ? 'Đang bật' : 'Đã tắt'), render: (r) => <span className={`badge ${r.active ? 'ACTIVE' : ''}`}>{r.active ? 'Đang bật' : 'Đã tắt'}</span> },
  ];

  return (
    <>
      <PageHead title="Thông báo hệ thống" note="Thông báo đang bật hiện ở đầu mọi trang.">
        <button onClick={() => setForm(EMPTY)}>+ Thêm thông báo</button>
      </PageHead>
      <Alerts error={error} msg={msg} />
      <DataTable
        columns={columns}
        rows={rows}
        actions={(r) => (
          <>
            <button className="outline" onClick={() => setForm(r)}>Sửa</button>
            <button className="danger" onClick={() => remove(r)}>Xóa</button>
          </>
        )}
      />
      {form && (
        <Modal title={form.id ? 'Sửa thông báo' : 'Thông báo mới'} onClose={close}>
          <form className="form-grid" onSubmit={save}>
            <label className="full"><span>Tiêu đề<Req /></span><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label className="full"><span>Nội dung<Req /></span><textarea required rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
            <label>Loại
              <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="INFO">Thông tin</option>
                <option value="WARNING">Cảnh báo</option>
              </select>
            </label>
            <label>Hiển thị
              <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">Đang bật</option>
                <option value="0">Đã tắt</option>
              </select>
            </label>
            <div className="full form-actions"><button type="submit" disabled={!form.title.trim() || !form.body.trim()} data-why="Nhập tiêu đề và nội dung.">Lưu</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
