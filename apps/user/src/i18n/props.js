// Dịch chữ hiển thị trong props trước khi React dựng phần tử.
import { lang, tr } from './index';

const TEXT_PROPS = ['title', 'placeholder', 'aria-label', 'alt', 'label'];

export function localize(type, props) {
  if (lang !== 'en' || !props) return props;
  let out = props;
  const set = (name, value) => {
    if (value === props[name]) return;
    if (out === props) out = { ...props };
    out[name] = value;
  };
  for (const name of TEXT_PROPS) if (typeof props[name] === 'string') set(name, tr(props[name]));
  const { children } = props;
  if (typeof children === 'string') {
    // <option> không khai value thì giá trị là chữ hiển thị: giữ nguyên giá trị gốc.
    if (type === 'option' && props.value === undefined && tr(children) !== children) {
      out = { ...out, value: children };
    }
    set('children', tr(children));
  } else if (Array.isArray(children) && children.some((c) => typeof c === 'string' && tr(c) !== c)) {
    set('children', children.map((c) => (typeof c === 'string' ? tr(c) : c)));
  }
  return out;
}
