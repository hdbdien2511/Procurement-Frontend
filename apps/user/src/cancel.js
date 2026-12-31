import { api } from './api';
import { notify } from './notify';
import { askText } from './dialog';

// Hỏi lý do rồi hủy hồ sơ lỗi. Trả về false nếu người dùng bỏ qua.
export async function cancelRecord(type, id) {
  const reason = (await askText('Lý do hủy (không xác định được người duyệt, lập sai, nhận định sai...)'))?.trim();
  if (!reason) {
    if (reason === '') notify('Cần ghi lý do hủy.');
    return false;
  }
  await api(`/records/${type}/${id}/cancel`, { method: 'POST', body: { reason } });
  return true;
}
