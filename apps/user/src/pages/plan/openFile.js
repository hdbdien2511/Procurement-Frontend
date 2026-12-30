import { api } from '../../api';

export const isPdf = (name) => /\.pdf$/i.test(name);

// Trình duyệt chỉ hiển thị được PDF; loại khác chỉ tải về. load trả về Blob hoặc tệp đang chọn.
export async function openInTab(load) {
  // Mở cửa sổ ngay khi bấm để trình duyệt không chặn.
  const win = window.open('', '_blank');
  if (win) win.opener = null;
  try {
    const url = URL.createObjectURL(new Blob([await load()], { type: 'application/pdf' }));
    if (win) win.location = url;
    // Giữ đủ lâu để người dùng tải lại tab.
    setTimeout(() => URL.revokeObjectURL(url), 600000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

export const serverFile = (path) => async () => {
  const data = await api(path);
  return Uint8Array.from(atob(data.contentBase64), (ch) => ch.charCodeAt(0));
};
