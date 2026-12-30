// Chứng từ cần có theo loại hồ sơ: [khóa, tên, số tệp tối thiểu (0 = không bắt buộc)].
export const CHECKLIST = {
  TO_TRINH: [
    ['submission', 'Tờ trình', 1], ['quotes', '03 báo giá', 3], ['supplier', 'Hồ sơ nhà cung cấp', 1],
    ['compare', 'Biểu mẫu so sánh, đánh giá NCC', 1], ['other', 'Chứng từ liên quan khác', 0],
  ],
  HOP_DONG: [
    ['draft', 'Dự thảo hợp đồng', 1], ['approval', 'Tờ trình đã được duyệt', 1], ['supplier', 'Hồ sơ pháp lý nhà cung cấp', 1],
    ['other', 'Chứng từ liên quan khác', 0],
  ],
  PHU_LUC: [
    ['draft', 'Dự thảo phụ lục', 1], ['contract', 'Hợp đồng gốc', 1], ['approval', 'Tờ trình hoặc chấp thuận', 1],
    ['other', 'Chứng từ liên quan khác', 0],
  ],
};

// Loại chứng từ là văn bản cần rà soát; các loại còn lại là tệp liên quan.
export const isMainKind = (kind) => kind === 'submission' || kind === 'draft';

// Đã liên kết tờ trình trên hệ thống thì không phải đính kèm lại.
export function checklistState(docType, entries, linked) {
  return (CHECKLIST[docType] || []).map(([key, name, min]) => {
    const need = key === 'approval' && linked ? 0 : min;
    const files = entries.filter((e) => e.kind === key).map((e) => e.file);
    return { key, name, need, files, done: files.length >= Math.max(need, 1) || (need === 0 && key === 'approval' && Boolean(linked)) };
  });
}

export function nextKind(docType, entries, linked) {
  return checklistState(docType, entries, linked).find((i) => i.files.length < i.need)?.key || 'other';
}
