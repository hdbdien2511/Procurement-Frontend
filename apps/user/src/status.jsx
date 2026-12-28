export const STATUS_LABEL = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hiệu lực',
  RETURNED: 'Trả lại',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  NEW: 'Mới',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã xử lý',
  CLOSED: 'Đóng',
};

export const ROLE_LABEL = {
  REQUESTER: 'Đơn vị đề xuất',
  BUDGET_OWNER: 'Trưởng đơn vị (Owner Budget)',
  BMS_OFFICER: 'BMS chuyên viên',
  BMS_MANAGER: 'BMS quản lý',
  FAD_BUDGET: 'FAD ngân sách',
  FAD_CHECKER_1: 'FAD kiểm soát 1',
  FAD_CHECKER_2: 'FAD kiểm soát 2',
  FAD_ACCOUNTANT: 'FAD kế toán',
  FAD_TREASURY: 'FAD thủ quỹ',
  LEGAL_REVIEWER: 'Pháp chế',
  DOMAIN_EXPERT: 'Chuyên gia',
  APPROVER: 'Người phê duyệt',
  EXECUTIVE: 'Lãnh đạo',
  SUPPLIER_USER: 'Nhà cung cấp',
  INTERNAL_AUDITOR: 'Kiểm toán nội bộ',
  SUPER_ADMIN: 'Quản trị hệ thống (CNTT)',
  ADMIN: 'Quản trị nghiệp vụ mua sắm',
};

export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status] || status}</span>;

// Tiến trình duyệt của một hồ sơ.
export function FlowSteps({ flow, stepIndex, status }) {
  if (!flow?.length) return null;
  const done = status === 'ACTIVE' || status === 'APPROVED';
  return (
    <ol className="steps">
      {flow.map((s, i) => {
        let state = 'todo';
        if (done || i < stepIndex) state = 'done';
        else if (i === stepIndex && status === 'PENDING') state = 'current';
        else if (i === stepIndex && status === 'RETURNED') state = 'returned';
        else if (i === stepIndex && status === 'REJECTED') state = 'stopped';
        return (
          <li key={s.id} className={state}>
            <b>{state === 'done' ? '✓' : i + 1}</b>
            <span>{s.name}<small>{ROLE_LABEL[s.role] || s.role}</small></span>
          </li>
        );
      })}
    </ol>
  );
}
