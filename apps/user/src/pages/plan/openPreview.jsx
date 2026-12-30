import { renderToStaticMarkup } from 'react-dom/server';
import { Content, readView } from './FilePreviewModal';
import { ApiError } from '../../api';
import { openInTab, POPUP_BLOCKED } from './openFile';

// PDF mở bằng trình xem của trình duyệt; Word, Excel, Outlook dựng thành trang đọc.
export async function openPreviewTab(name, load) {
  if (/\.pdf$/i.test(name)) return openInTab(load);
  // Mở cửa sổ ngay khi bấm để trình duyệt không chặn.
  const win = window.open('', '_blank');
  if (!win) throw new ApiError(0, 'POPUP', POPUP_BLOCKED);
  win.opener = null;
  try {
    const view = await readView(name, load);
    const doc = win.document;
    doc.title = name;
    const theme = document.documentElement.dataset.theme;
    if (theme) doc.documentElement.dataset.theme = theme;
    for (const node of document.querySelectorAll('style, link[rel="stylesheet"]')) {
      const copy = doc.importNode(node, true);
      if (node.href) copy.href = node.href;
      doc.head.appendChild(copy);
    }
    doc.body.innerHTML = `<main class="file-page">${renderToStaticMarkup(<div className="card"><Content view={view} name={name} /></div>)}</main>`;
    const title = doc.createElement('h2');
    title.textContent = name;
    doc.body.firstChild.prepend(title);
  } catch (e) {
    win.close();
    throw e;
  }
  return undefined;
}
