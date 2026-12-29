// Ngôn ngữ giao diện: 'vi' (gốc) hoặc 'en'. Thêm câu mới thì thêm bản dịch vào en.js.
import en from './en';
import { makeTranslator } from './translate';

const KEY = 'lang';
export const lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'vi';
export const tr = lang === 'en' ? makeTranslator(en) : (text) => text;

// Tải lại trang để mọi nhãn tính sẵn đổi theo.
export function setLang(next) {
  localStorage.setItem(KEY, next);
  window.location.reload();
}

document.documentElement.lang = lang;
if (lang === 'en') {
  for (const name of ['confirm', 'alert', 'prompt']) {
    const native = window[name].bind(window);
    window[name] = (message, ...rest) => native(tr(message), ...rest);
  }
}
