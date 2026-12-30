import { api, ApiError } from '../../api';

export const POPUP_BLOCKED = 'Trình duyệt đã chặn tab mới. Hãy cho phép cửa sổ bật lên cho trang này rồi bấm lại.';

export const isPdfName = (name) => /\.pdf$/i.test(name);

// Chỉ dùng cho PDF. load trả về Blob, mảng byte hoặc tệp đang chọn.
export async function openInTab(load) {
  // Mở cửa sổ ngay khi bấm để trình duyệt không chặn.
  const win = window.open('', '_blank');
  if (!win) throw new ApiError(0, 'POPUP', POPUP_BLOCKED);
  win.opener = null;
  try {
    const url = URL.createObjectURL(new Blob([await load()], { type: 'application/pdf' }));
    win.location = url;
    // Giữ đủ lâu để người dùng tải lại tab.
    setTimeout(() => URL.revokeObjectURL(url), 600000);
  } catch (e) {
    win.close();
    throw e;
  }
}

export const serverFile = (path) => async () => {
  const data = await api(path);
  return Uint8Array.from(atob(data.contentBase64), (ch) => ch.charCodeAt(0));
};
