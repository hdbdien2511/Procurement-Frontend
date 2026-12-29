export const STATUS_LABEL = {
  DRAFT: 'Nháp',
  PENDING: 'Chờ duyệt',
  ACTIVE: 'Hiệu lực',
  RETURNED: 'Trả lại',
  APPROVED: 'Đã duyệt',
  OPEN: 'Đang chấm',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
  NEW: 'Mới',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã xử lý',
  NEED_INFO: 'Chờ bổ sung',
  DEPLOYED: 'Thành công',
  DEPLOY_FAILED: 'Thất bại',
  ROLLED_BACK: 'Lỗi, đã quay lại bản cũ',
  RUNNING: 'Đang triển khai',
  CLOSED: 'Đóng',
  MOI_NHAN: 'Mới nhận',
  DANG_REVIEW: 'Đang rà soát',
  CHO_BO_SUNG: 'Chờ bổ sung',
  DAT_YEU_CAU: 'Đạt yêu cầu',
  TU_CHOI: 'Từ chối',
  DA_HUY: 'Đã hủy',
  DA_GOP: 'Đã gộp',
  CHO_NHAN: 'Chờ nhận',
  DANG_XEM: 'Đang xem',
  DAT: 'Đạt',
  BO_SUNG: 'Yêu cầu bổ sung',
  DA_DONG: 'Đã đóng',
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
  REVIEW_LEAD: 'Điều phối rà soát',
  DOMAIN_EXPERT: 'Chuyên gia',
  APPROVER: 'Người phê duyệt',
  EXECUTIVE: 'Lãnh đạo',
  SUPPLIER_USER: 'Nhà cung cấp',
  INTERNAL_AUDITOR: 'Kiểm toán nội bộ',
  SUPER_ADMIN: 'Quản trị hệ thống (CNTT)',
  ADMIN: 'Quản trị nghiệp vụ mua sắm',
};

export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status] || status}</span>;

export const DUTY = { L: ['L', 'Lập'], CONTROL: ['KS', 'Kiểm soát'], APPROVE: ['PD', 'Phê duyệt'] };
export const Duty = ({ kind }) => (DUTY[kind] ? <span className={`duty ${DUTY[kind][0]}`} title={DUTY[kind][1]}>{DUTY[kind][0]}</span> : null);
// Hồ sơ cũ chưa lưu kind: bước cuối là Phê duyệt.
export const kindOf = (flow, i) => flow[i]?.kind || (i === flow.length - 1 ? 'APPROVE' : 'CONTROL');

// Tiến trình duyệt của một hồ sơ.
export function FlowSteps({ flow, stepIndex, status }) {
  if (!flow?.length) return null;
  const done = status === 'ACTIVE' || status === 'APPROVED';
  return (
    <ol className="steps">
      <li className="done"><b>✓</b><span><Duty kind="L" /> Lập hồ sơ<small>Người tạo</small></span></li>
      {flow.map((s, i) => {
        let state = 'todo';
        if (done || i < stepIndex) state = 'done';
        else if (i === stepIndex && status === 'PENDING') state = 'current';
        else if (i === stepIndex && status === 'RETURNED') state = 'returned';
        else if (i === stepIndex && status === 'REJECTED') state = 'stopped';
        return (
          <li key={s.id} className={state}>
            <b>{state === 'done' ? '✓' : i + 1}</b>
            <span><Duty kind={kindOf(flow, i)} /> {s.name}<small>{ROLE_LABEL[s.role] || s.role}</small></span>
          </li>
        );
      })}
    </ol>
  );
}
