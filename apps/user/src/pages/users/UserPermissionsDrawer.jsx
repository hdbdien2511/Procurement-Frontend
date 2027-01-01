import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Alerts, Modal, Skeleton } from '../../ui';
import RoleCards from '../RoleCards';
import ApprovalLevelMatrix from './ApprovalLevelMatrix';
import { systemRoleOf } from './model';

const ACTIONS = {
  USER_CREATE: 'Tạo tài khoản',
  USER_UPDATE: 'Sửa tài khoản',
  USER_ACCESS_UPDATE: 'Đổi vai trò, phạm vi',
  USER_PASSWORD_RESET: 'Đặt lại mật khẩu',
};

const flip = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

function History({ userId, model }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/audit')
      .then((all) => setRows(all.filter((r) => ['user', 'user_access'].includes(r.entity) && String(r.entityId) === String(userId))))
      .catch((e) => { setError(e.message); setRows([]); });
  }, [userId]);
  if (!rows) return <Skeleton />;
  const names = (list) => list.map(model.roleName).join(', ') || '-';
  return (
    <>
      <Alerts error={error} />
      {!error && !rows.length && <p className="muted">Chưa có thay đổi nào trong phạm vi nhật ký bạn được xem.</p>}
      <ul className="audit-trail">
        {rows.map((r) => (
          <li key={r.id}>
            <h4>{ACTIONS[r.action] || r.action}</h4>
            <p><span>Người thực hiện</span><span>{r.actorName || '-'}</span></p>
            <p><span>Thời điểm</span><span>{new Date(r.createdAt).toLocaleString('vi-VN')}</span></p>
            {r.action === 'USER_ACCESS_UPDATE' && (
              <>
                <p><span>Vai trò trước</span><span>{names(r.before?.roles || [])}</span></p>
                <p><span>Vai trò sau</span><span>{names(r.after?.roles || [])}</span></p>
                <p><span>Phòng ban trước</span><span>{(r.before?.divisions || []).join(', ') || '-'}</span></p>
                <p><span>Phòng ban sau</span><span>{(r.after?.divisions || []).join(', ') || '-'}</span></p>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function UserPermissionsDrawer({ user, data, model, editable, note, canHistory, startTab, onSave, onClose }) {
  const [tab, setTab] = useState(startTab);
  const [roles, setRoles] = useState(user.roles);
  const [divisions, setDivisions] = useState(user.divisions);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const system = Boolean(systemRoleOf(user));
  const list = data.roles.filter((r) => (editable ? !r.isSystem && (r.active || roles.includes(r.code)) : roles.includes(r.code)));
  const scope = model.scopeOf(roles, divisions);

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      await onSave(user.id, { roles, divisions });
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  const toggleGroup = (group) => {
    const codes = model.codesOf(group);
    setDivisions(codes.every((c) => divisions.includes(c)) ? divisions.filter((c) => !codes.includes(c)) : [...new Set([...divisions, ...codes])]);
  };

  const chip = (key, label, on, onClick) => (
    <button type="button" key={key} className={`check ${on ? 'on' : ''}`} aria-pressed={on} disabled={!editable} data-why={note} onClick={onClick}>{label}</button>
  );

  return (
    <Modal title={`Phân quyền: ${user.fullName}`} drawer onClose={onClose}>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'access'} className={tab === 'access' ? 'on' : ''} onClick={() => setTab('access')}>Vai trò & phạm vi</button>
        {canHistory && <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>Lịch sử phân quyền</button>}
      </div>
      {tab === 'history' ? <History userId={user.id} model={model} /> : (
        <>
          {note && <p className="notice">{note}</p>}
          <div className="drawer-sum">
            <span className={`scope ${scope.kind}`}>{scope.text}</span>
            <ApprovalLevelMatrix duties={model.dutiesOf({ roles })} />
          </div>
          {editable && !system && roles.length > 0 && scope.kind === 'none' && !roles.every((r) => r === 'SUPPLIER_USER') && (
            <div className="alert warn">Chưa chọn Phòng ban: vai trò theo Phòng ban sẽ không lập hay xử lý được hồ sơ nào.</div>
          )}
          <h4>Vai trò</h4>
          {list.length
            ? <RoleCards roles={list} selected={roles} catalog={data.permissions || []} roleName={model.roleName} onToggle={editable ? (code) => setRoles(flip(roles, code)) : undefined} />
            : <p className="muted">Chưa có vai trò.</p>}
          {!system && (
            <>
              <h4>Phạm vi dữ liệu</h4>
              {scope.text === 'Toàn công ty' && <p className="muted">Vai trò đang chọn đọc được toàn công ty. Phòng ban bên dưới chỉ áp dụng cho các vai trò còn lại.</p>}
              {model.groups.length > 0 && (
                <>
                  <small>Theo Khối</small>
                  <div className="checks">{model.groups.map((g) => chip(g, g, model.codesOf(g).every((c) => divisions.includes(c)), () => toggleGroup(g)))}</div>
                </>
              )}
              <small>Theo Phòng ban</small>
              <div className="checks">{data.divisions.map((d) => chip(d.code, d.code, divisions.includes(d.code), () => setDivisions(flip(divisions, d.code))))}</div>
            </>
          )}
          <Alerts error={error} />
          {editable && (
            <div className="form-actions">
              <button type="button" className="outline" onClick={onClose}>Hủy</button>
              <button type="button" disabled={saving} onClick={() => void save()}>{saving ? 'Đang lưu...' : 'Lưu phân quyền'}</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
