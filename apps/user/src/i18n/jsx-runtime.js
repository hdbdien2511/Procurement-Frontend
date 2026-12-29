// Thay cho react/jsx-runtime (khai trong vite.config.js) để dịch chữ tại một chỗ.
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from 'react/jsx-runtime';
import { localize } from './props';

export { Fragment };
export const jsx = (type, props, key) => reactJsx(type, localize(type, props), key);
export const jsxs = (type, props, key) => reactJsxs(type, localize(type, props), key);
