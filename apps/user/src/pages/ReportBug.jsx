import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from '../icons';
import { Alerts, Modal, Req } from '../ui';

const MAX_IMAGES = 4;
const MAX_CHARS = 2_600_000; // data URL khoảng 1,9MB ảnh

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Không đọc được file.'));
  reader.readAsDataURL(file);
});

// Ảnh chụp màn hình lớn được thu nhỏ để không vượt giới hạn.
async function toImage(file) {
  const url = await readAsDataUrl(file);
  if (url.length <= MAX_CHARS) return url;
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(1, 1920 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export default function ReportBug({ page, onClose }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('NORMAL');
  const [images, setImages] = useState([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');

  const add = async (files) => {
    const list = [...files].filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    if (!list.length) return;
    try {
      const urls = await Promise.all(list.map(toImage));
      setImages((old) => [...old, ...urls].slice(0, MAX_IMAGES));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    const onPaste = (e) => {
      const files = [...e.clipboardData.items].filter((i) => i.kind === 'file').map((i) => i.getAsFile());
      if (files.length) {
        e.preventDefault();
        void add(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api('/feedback', { method: 'POST', body: { title, description, severity, page, images } });
      setSent(r.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Báo lỗi / góp ý" onClose={onClose}>
      {sent ? (
        <>
          <div className="alert ok">Đã gửi báo lỗi #{sent}. Theo dõi tại mục "Báo lỗi của tôi".</div>
          <button type="button" onClick={onClose}>Đóng</button>
        </>
      ) : (
        <form onSubmit={submit} className="form-grid">
          <label className="full"><span>Tiêu đề<Req /></span><input required value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
          <label className="full"><span>Mô tả lỗi<Req /></span><textarea required rows={4} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} placeholder="Bạn đang làm gì, kết quả nhận được, kết quả mong muốn" /></label>
          <label>Mức độ
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="LOW">Nhẹ</option>
              <option value="NORMAL">Bình thường</option>
              <option value="HIGH">Nghiêm trọng</option>
            </select>
          </label>
          <label>Màn hình<input value={page} readOnly /></label>
          <label
            className={`dropzone full ${over ? 'over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}
          >
            <Icon name="image" size={28} />
            <b>Dán (Ctrl+V), kéo thả hoặc bấm để chọn ảnh</b>
            <small>Tối đa {MAX_IMAGES} ảnh. Che thông tin nhạy cảm trước khi gửi.</small>
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
          </label>
          {images.length > 0 && (
            <div className="thumbs full">
              {images.map((src, i) => (
                <figure key={src.slice(-40) + i}>
                  <img src={src} alt={`Ảnh đính kèm ${i + 1}`} />
                  <button type="button" className="danger" onClick={() => setImages(images.filter((_, n) => n !== i))} aria-label="Bỏ ảnh">✕</button>
                </figure>
              ))}
            </div>
          )}
          <div className="full"><Alerts error={error} /></div>
          <div className="full form-actions">
            <button type="button" className="outline" onClick={onClose}>Hủy</button>
            <button type="submit" disabled={busy || !title.trim() || !description.trim()} data-why="Nhập tiêu đề và mô tả lỗi.">{busy ? 'Đang gửi...' : 'Gửi báo lỗi'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
