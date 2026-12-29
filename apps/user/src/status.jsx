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
  DAT_YEU_CAU: 'Đạt, chờ ký',
  DA_KY_DUYET: 'Đã ký duyệt',
  KHONG_DUYET: 'Không được duyệt',
  CHO_KY: 'Chờ ký',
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
  REQUESTER: 'Trưởng phòng Nghiệp vụ (TPNV)',
  BUDGET_OWNER: 'Giám đốc Nghiệp vụ (GĐNV)',
  GROUP_DIRECTOR: 'Giám đốc Điều hành Khối (GĐĐH)',
  BMS_OFFICER: 'Chuyên viên Mua sắm (BMS)',
  BMS_MANAGER: 'Quản lý Mua sắm (BMS)',
  FAD_BUDGET: 'Tài chính Kế toán - Ngân sách (FAD)',
  FAD_CHECKER_1: 'Tài chính Kế toán - Kiểm soát 1 (FAD)',
  FAD_CHECKER_2: 'Tài chính Kế toán - Kiểm soát 2 (FAD)',
  FAD_ACCOUNTANT: 'Tài chính Kế toán - Kế toán (FAD)',
  FAD_TREASURY: 'Tài chính Kế toán - Thủ quỹ (FAD)',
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
