// Chuyển chữ tiếng Việt sang tiếng Anh. Khóa từ điển là chính câu tiếng Việt; {0}, {1} là chỗ chèn giá trị.
const HAS_VI = /[À-ỹĐđ]/;
const SEPARATORS = [', ', ' · '];

export function makeTranslator(dictionary) {
  const patterns = Object.keys(dictionary)
    .filter((k) => /\{\d+\}/.test(k) && k.replace(/\{\d+\}/g, '').trim().length >= 4)
    .sort((a, b) => b.replace(/\{\d+\}/g, '').length - a.replace(/\{\d+\}/g, '').length)
    .map((k) => {
      const order = [];
      const source = k.split(/(\{\d+\})/).map((part) => {
        const slot = part.match(/^\{(\d+)\}$/);
        if (!slot) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        order.push(slot[1]);
        return '([\\s\\S]*?)';
      }).join('');
      return { regex: new RegExp(`^${source}$`), order, english: dictionary[k] };
    });
  const cache = new Map();

  const exact = (key) => (Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : null);

  function lookup(key) {
    const hit = exact(key);
    if (hit !== null) return hit;
    for (const sep of SEPARATORS) {
      const parts = key.split(sep);
      if (parts.length > 1 && parts.every((p) => exact(p) !== null)) return parts.map(exact).join(sep);
    }
    if (!HAS_VI.test(key)) return null;
    for (const { regex, order, english } of patterns) {
      const m = key.match(regex);
      if (!m) continue;
      const values = {};
      order.forEach((slot, i) => { values[slot] = exact(m[i + 1]) ?? m[i + 1]; });
      return english.replace(/\{(\d+)\}/g, (_, slot) => values[slot] ?? '');
    }
    return null;
  }

  return (text) => {
    if (typeof text !== 'string') return text;
    if (cache.has(text)) return cache.get(text);
    const key = text.replace(/\s+/g, ' ').trim();
    const found = key ? lookup(key) : null;
    const out = found === null ? text : `${/^\s/.test(text) ? ' ' : ''}${found}${/\s$/.test(text) ? ' ' : ''}`;
    if (cache.size < 5000) cache.set(text, out);
    return out;
  };
}
