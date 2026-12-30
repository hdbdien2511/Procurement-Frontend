// Đọc sheet đầu tiên của file .xlsx thành mảng dòng, không cần thư viện ngoài.
// Ô số trả về kiểu number (ngày là số thứ tự của Excel), ô chữ trả về string.
const decoder = new TextDecoder();

export async function unzip(buffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('File không phải .xlsx hợp lệ.');
  const entries = new Map();
  let p = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i += 1) {
    const nameLength = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.set(decoder.decode(new Uint8Array(buffer, p + 46, nameLength)), {
      method: view.getUint16(p + 10, true),
      data: new Uint8Array(buffer, start, view.getUint32(p + 20, true)),
    });
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return async (name) => {
    const e = entries.get(name);
    if (!e) return '';
    if (e.method === 0) return decoder.decode(e.data);
    const stream = new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text();
  };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const unescapeXml = (s) => s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (all, e) => {
  if (e[0] !== '#') return ENTITIES[e] ?? all;
  return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
});

// Các phần tử <tag>, kể cả dạng tự đóng và có tiền tố namespace.
const elements = (xml, tag) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, 'g'))]
  .map((m) => ({ attrs: m[1] || '', body: m[2] || '' }));
const attr = (attrs, name) => attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const textOf = (xml) => unescapeXml(elements(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => t.body).join(''));

const columnIndex = (ref) => [...ref.replace(/\d+$/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function readXlsx(buffer) {
  const read = await unzip(buffer);
  const workbook = await read('xl/workbook.xml');
  const sheetId = attr(elements(workbook, 'sheet')[0]?.attrs || '', 'r:id');
  const rel = elements(await read('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => attr(r.attrs, 'Id') === sheetId);
  const target = attr(rel?.attrs || '', 'Target') || 'worksheets/sheet1.xml';
  const sheet = await read(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  if (!sheet) throw new Error('File .xlsx không có sheet dữ liệu.');
  const shared = elements(await read('xl/sharedStrings.xml'), 'si').map((si) => textOf(si.body));

  return elements(sheet, 'row').map((row) => {
    const cells = [];
    for (const c of elements(row.body, 'c')) {
      const type = attr(c.attrs, 't');
      const value = elements(c.body, 'v')[0]?.body;
      let v = '';
      if (type === 'inlineStr') v = textOf(c.body);
      else if (value !== undefined) {
        if (type === 's') v = shared[Number(value)] ?? '';
        else if (type === 'str' || type === 'b' || type === 'e') v = unescapeXml(value);
        else v = Number(value);
      }
      cells[columnIndex(attr(c.attrs, 'r') || 'A1')] = v;
    }
    return Array.from(cells, (v) => v ?? '');
  });
}
