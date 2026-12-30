import { DUTY, ROLE_LABEL } from '../../status';
import { tr } from '../../i18n';

export const SYSTEM_ROLES = ['SUPER_ADMIN', 'ADMIN'];
export const DUTY_KINDS = ['L', 'CONTROL', 'APPROVE'];
export const COLUMNS = [
  { key: 'unit', label: 'Đơn vị & phòng ban' },
  { key: 'roles', label: 'Vai trò & phân quyền' },
  { key: 'scope', label: 'Phạm vi dữ liệu' },
  { key: 'duties', label: 'Cấp duyệt', head: 'Cấp duyệt (L·KS·PD)' },
  { key: 'status', label: 'Trạng thái' },
];

export const systemRoleOf = (u) => u.roles.find((r) => SYSTEM_ROLES.includes(r)) || '';

export const initials = (name) => name.replace(/\(.*\)/g, ' ').split(/[\s._-]+/).filter(Boolean)
  .slice(-2).map((w) => w[0]).join('').toUpperCase();

export const statusText = (u) => (!u.active ? 'Vô hiệu' : u.locked ? 'Tạm khóa' : 'Hoạt động');

const groupLabel = (name) => (/^khối/i.test(name) ? name : `Khối ${name}`);

// Các hàm cần danh mục vai trò, phòng ban và cấp duyệt của GET /admin/users.
export function makeModel(data) {
  const roleName = (code) => ROLE_LABEL[code] || data.roles.find((r) => r.code === code)?.name || code;
  const divisionName = (code) => data.divisions.find((d) => d.code === code)?.name || '';
  const groups = [...new Set(data.divisions.map((d) => d.groupName).filter(Boolean))];
  const codesOf = (group) => data.divisions.filter((d) => d.groupName === group).map((d) => d.code);

  const dutiesOf = (u) => DUTY_KINDS.filter((k) => u.roles.some((r) => (data.duties?.[r] || []).includes(DUTY[k][0])));

  // Vai trò chính đứng trước: quản trị, phê duyệt, kiểm soát, còn lại.
  const weight = (code) => {
    if (SYSTEM_ROLES.includes(code)) return 0;
    const duties = data.duties?.[code] || [];
    return duties.includes(DUTY.APPROVE[0]) ? 1 : duties.includes(DUTY.CONTROL[0]) ? 2 : 3;
  };
  const mainRoles = (u) => [...u.roles].sort((a, b) => weight(a) - weight(b));

  // Phạm vi thực tế: vai trò đọc toàn công ty thì không xét phòng ban được gán.
  const scopeOf = (roles, divisions) => {
    if (roles.includes('SUPER_ADMIN')) return { text: 'Toàn hệ thống', kind: 'wide' };
    if (roles.includes('ADMIN') || data.roles.some((r) => roles.includes(r.code) && r.readAll)) return { text: 'Toàn công ty', kind: 'wide' };
    if (!divisions.length) return { text: 'Chưa gán', kind: 'none' };
    const group = groups.find((g) => {
      const codes = codesOf(g);
      return codes.length === divisions.length && codes.every((c) => divisions.includes(c));
    });
    if (group) return { text: groupLabel(group), kind: 'part' };
    return { text: divisions.length === 1 ? divisions[0] : `${divisions.length} phòng ban`, kind: 'part' };
  };

  return { roleName, divisionName, groups, codesOf, dutiesOf, mainRoles, scopeOf };
}

export const exportRows = (users, model) => [
  ['Tên đăng nhập', 'Họ tên', 'Email', 'Khối', 'Phòng ban', 'Vai trò', 'Phạm vi dữ liệu', 'Cấp duyệt', 'Trạng thái'].map(tr),
  users.map((u) => [
    u.username, u.fullName, u.email || '', u.groupName || '', u.department || '',
    u.roles.map((r) => tr(model.roleName(r))).join(', '),
    [tr(model.scopeOf(u.roles, u.divisions).text), u.divisions.join(', ')].filter(Boolean).join(': '),
    model.dutiesOf(u).map((k) => DUTY[k][0]).join(' '),
    tr(statusText(u)),
  ]),
];
