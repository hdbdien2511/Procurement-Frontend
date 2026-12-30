import { api } from '../../api';
import { Modal } from '../../ui';

export const isPdf = (name) => /\.pdf$/i.test(name);

// Tệp đã lưu trên máy chủ: đổi sang địa chỉ tạm để xem trong trang.
export async function pdfUrl(path) {
  const data = await api(path);
  const bytes = Uint8Array.from(atob(data.contentBase64), (ch) => ch.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

export default function FullScreenPreviewModal({ name, url, onClose }) {
  return (
    <Modal title={name} wide onClose={onClose}>
      <iframe className="pdf-full" src={url} title={name} />
    </Modal>
  );
}
