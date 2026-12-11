import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

const KINDS = [
  ['cost-codes', 'costCodes', 'Mã chi phí'],
  ['cost-centers', 'costCenters', 'Cost Center'],
  ['projects', 'projects', 'Dự án'],
  ['divisions', 'divisions', 'Khối/Phòng ban'],
];

export default function Catalog() {
  const [kind, setKind] = useState(KINDS[0]);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ code: '', name: '' });
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [path, key, title] = kind;

  const load = useCallback(() => {
    api('/catalog').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (fn, ok) => {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const create = (e) => {
    e.preventDefault();
    void run(async () => {
      await api(`/catalog/${path}`, { method: 'POST', body: form });
      setForm({ code: '', name: '' });
    }, 'Đã tạo mã.');
  };

  const update = (row, patch, ok) =>
    run(async () => {
      await api(`/catalog/${path}/${row.code}`, { method: 'PUT', body: { name: row.name, active: row.active, ...patch } });
      setEdit(null);
    }, ok);

  const remove = (row) => {
    if (!window.confirm(`Xóa mã ${row.code}?`)) return;
    void run(() => api(`/catalog/${path}/${row.code}`, { method: 'DELETE' }), 'Đã xóa.');
  };

  return (
    <>
      <h2>Danh mục</h2>
      <div className="row">
        {KINDS.map((k) => (
          <button
            key={k[0]}
            className={k[0] === path ? '' : 'secondary'}
            onClick={() => { setKind(k); setEdit(null); setError(''); setMsg(''); }}
          >{k[2]}</button>
        ))}
      </div>
      {error && <div className="error">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      <form className="card" onSubmit={create}>
        <div className="row">
          <label>Mã<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>
          <label style={{ flex: 1 }}>Tên {title}
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <button type="submit" disabled={!form.code.trim() || !form.name.trim()}>Tạo mã</button>
        </div>
      </form>

      <table>
        <thead><tr><th>Mã</th><th>Tên</th><th>Trạng thái</th><th /></tr></thead>
        <tbody>
          {data?.[key].map((row) => (
            <tr key={row.code}>
              <td>{row.code}</td>
              <td>
                {edit?.code === row.code
                  ? <input style={{ width: '100%' }} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                  : row.name}
              </td>
              <td><span className={`badge ${row.active ? 'ACTIVE' : ''}`}>{row.active ? 'Đang dùng' : 'Ngừng dùng'}</span></td>
              <td>
                {edit?.code === row.code ? (
                  <>
                    <button disabled={!edit.name.trim()} onClick={() => void update(row, { name: edit.name }, 'Đã lưu.')}>Lưu</button>{' '}
                    <button className="secondary" onClick={() => setEdit(null)}>Hủy</button>
                  </>
                ) : (
                  <>
                    <button className="secondary" onClick={() => setEdit({ code: row.code, name: row.name })}>Sửa</button>{' '}
                    <button className="secondary" onClick={() => void update(row, { active: !row.active }, 'Đã cập nhật.')}>
                      {row.active ? 'Ngừng dùng' : 'Dùng lại'}
                    </button>{' '}
                    <button className="danger" onClick={() => remove(row)}>Xóa</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {data && data[key].length === 0 && <tr><td colSpan={4} className="muted">Chưa có mã nào.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
