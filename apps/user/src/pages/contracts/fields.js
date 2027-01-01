// Giá trị chọn của các trường thống kê hợp đồng. Mã phải khớp Backend.
export const PARTY = { ORG: 'Tổ chức', PERSON: 'Cá nhân' };
export const FORM = {
  NGUYEN_TAC: 'Hợp đồng nguyên tắc', TRON_GOI: 'Mua đứt bán đoạn', DON_GIA: 'Theo đơn giá, khối lượng', DICH_VU_KY: 'Dịch vụ định kỳ',
  THUE: 'Thuê', KHAC: 'Khác',
};
export const REVIEWED = { PORTAL: 'Đã rà soát trên cổng', OUTSIDE: 'Đã rà soát ngoài hệ thống', IN_PROGRESS: 'Đang rà soát', NONE: 'Chưa rà soát' };
export const codeList = (text) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
