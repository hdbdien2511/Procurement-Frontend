// So hai bản Word theo đoạn văn và theo từ. Không so định dạng và ghi chú (comment).
const MAX_CELLS = 16e6;

// Mỗi đoạn văn một dòng; mỗi hàng của bảng một dòng.
export const toLines = (blocks) => blocks
  .flatMap((b) => (b.rows ? b.rows.map((r) => r.join(' | ')) : [b.text]))
  .map((s) => s.trim())
  .filter(Boolean);

// Dãy con chung dài nhất: trả về [{type: 'same' | 'del' | 'ins', value}].
export function diff(a, b) {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
  const x = a.slice(head, a.length - tail);
  const y = b.slice(head, b.length - tail);
  const same = (value) => ({ type: 'same', value });
  let middle;
  if ((x.length + 1) * (y.length + 1) > MAX_CELLS) {
    middle = [...x.map((value) => ({ type: 'del', value })), ...y.map((value) => ({ type: 'ins', value }))];
  } else {
    const width = y.length + 1;
    const table = new Int32Array((x.length + 1) * width);
    for (let i = x.length - 1; i >= 0; i -= 1) {
      for (let j = y.length - 1; j >= 0; j -= 1) {
        table[i * width + j] = x[i] === y[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
      }
    }
    middle = [];
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { middle.push(same(x[i])); i += 1; j += 1; }
      else if (i < x.length && (j >= y.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) { middle.push({ type: 'del', value: x[i] }); i += 1; }
      else { middle.push({ type: 'ins', value: y[j] }); j += 1; }
    }
  }
  return [...a.slice(0, head).map(same), ...middle, ...a.slice(a.length - tail).map(same)];
}

const words = (s) => s.split(/(\s+)/).filter(Boolean);

// Hai đoạn đủ giống nhau thì coi là một đoạn được sửa.
function pair(before, after) {
  const parts = diff(words(before), words(after));
  const kept = parts.filter((p) => p.type === 'same').reduce((n, p) => n + p.value.trim().length, 0);
  return kept * 10 >= Math.max(before.length, after.length) * 3 ? parts : null;
}

// Trả về các đoạn {type: 'same' | 'del' | 'ins' | 'edit', text | parts}.
export function compareLines(before, after) {
  const out = [];
  const dels = [];
  const inss = [];
  const flush = () => {
    for (let k = 0; k < Math.max(dels.length, inss.length); k += 1) {
      const parts = k < dels.length && k < inss.length ? pair(dels[k], inss[k]) : null;
      if (parts) out.push({ type: 'edit', parts });
      else {
        if (k < dels.length) out.push({ type: 'del', text: dels[k] });
        if (k < inss.length) out.push({ type: 'ins', text: inss[k] });
      }
    }
    dels.length = 0;
    inss.length = 0;
  };
  for (const item of diff(before, after)) {
    if (item.type === 'del') dels.push(item.value);
    else if (item.type === 'ins') inss.push(item.value);
    else {
      flush();
      out.push({ type: 'same', text: item.value });
    }
  }
  flush();
  return out;
}

const prefix = (a, b) => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n += 1;
  return n;
};

// Bản gốc chọn sẵn: bản người đề xuất cùng tên, gần nhất trước tệp này; không có thì tệp Word
// yêu cầu review có tên giống nhất (ví dụ "Hợp đồng_reviewed.docx"). Người xem đổi được.
export function baseOf(files, file) {
  if (!/\.docx$/i.test(file.name)) return null;
  const name = file.name.toLowerCase();
  const earlier = (f) => (file.kind === 'REVIEWER' ? f.round <= file.round : f.round < file.round || (f.round === file.round && f.id < file.id));
  // Chỉ lấy tệp tải lên trước, để bản gốc đầu tiên không bị so ngược.
  const others = files.filter((f) => f.id < file.id && /\.docx$/i.test(f.name));
  const same = others
    .filter((f) => f.kind === 'REQUESTER' && f.name.toLowerCase() === name && earlier(f))
    .sort((a, b) => b.round - a.round || b.id - a.id)[0];
  if (same) return same;
  const score = (f) => (f.kind === 'REQUESTER' ? 100000 : 0) + prefix(f.name.toLowerCase(), name);
  return others.sort((a, b) => score(b) - score(a) || a.id - b.id)[0] || null;
}
