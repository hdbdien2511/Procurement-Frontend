// Đọc nội dung .docx và .msg ngay trên trình duyệt để xem nhanh, không cần thư viện ngoài.
import { unescapeXml, unzip } from './xlsx';

// Trả về mảng khối: {text} là đoạn văn, {rows} là bảng.
export function docxBlocks(xml) {
  const blocks = [];
  const tables = [];
  let text = '';
  let inText = false;
  // Bỏ chữ ở vị trí cũ khi di chuyển đoạn và bản dự phòng của khung chữ, nếu không sẽ bị lặp.
  let skip = 0;
  for (const [, tag, plain] of xml.matchAll(/<([^>]+)>|([^<]+)/g)) {
    if (plain !== undefined) {
      if (inText && !skip) text += unescapeXml(plain);
      continue;
    }
    const closing = tag[0] === '/';
    const self = tag.endsWith('/');
    const name = tag.replace(/^\//, '').split(/[\s/]/)[0];
    if ((name === 'w:moveFrom' || name === 'mc:Fallback') && !self) skip += closing ? -1 : 1;
    else if (name === 'w:t') inText = !closing && !self;
    else if (name === 'w:tab' && self) text += '\t';
    else if (name === 'w:br' && self) text += '\n';
    else if (name === 'w:tbl' && !closing) tables.push([]);
    else if (name === 'w:tr' && !closing && tables.length) tables.at(-1).push([]);
    else if (name === 'w:tc' && !closing && tables.length) tables.at(-1).at(-1)?.push('');
    else if (name === 'w:p' && (closing || self)) {
      const row = tables.at(-1)?.at(-1);
      if (row?.length) row[row.length - 1] += `${row.at(-1) ? '\n' : ''}${text}`;
      else blocks.push({ text });
      text = '';
    } else if (name === 'w:tbl' && closing) {
      const rows = tables.pop();
      const outer = tables.at(-1)?.at(-1);
      // Bảng lồng trong ô: gộp chữ vào ô ngoài.
      if (outer?.length) outer[outer.length - 1] += rows.map((r) => r.join(' | ')).join('\n');
      else blocks.push({ rows });
    }
  }
  return blocks;
}

export async function readDocx(buffer) {
  const xml = await (await unzip(buffer))('word/document.xml');
  if (!xml) throw new Error('Không đọc được nội dung tệp Word.');
  return docxBlocks(xml);
}

// Ghi chú (comment) kèm đoạn chữ được ghi chú.
export async function readDocxComments(buffer) {
  const read = await unzip(buffer);
  const xml = await read('word/comments.xml');
  if (!xml) return [];
  const textOf = (part) => unescapeXml([...part.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<\/w:p>/g)].map((m) => m[1] ?? ' ').join('')).trim();
  const body = (await read('word/document.xml')) || '';
  return [...xml.matchAll(/<w:comment\s([^>]*)>([\s\S]*?)<\/w:comment>/g)].map(([, attrs, content]) => {
    const id = attrs.match(/w:id="([^"]*)"/)?.[1];
    const start = body.search(new RegExp(`<w:commentRangeStart[^>]*w:id="${id}"`));
    const end = body.search(new RegExp(`<w:commentRangeEnd[^>]*w:id="${id}"`));
    const anchor = start >= 0 && end > start ? textOf(body.slice(start, end)) : '';
    return {
      author: unescapeXml(attrs.match(/w:author="([^"]*)"/)?.[1] || ''),
      text: textOf(content),
      anchor: anchor.length > 160 ? `${anchor.slice(0, 160)}…` : anchor,
    };
  });
}

// .msg là tệp OLE (Compound File): bảng cấp phát sector, cây thư mục và các luồng thuộc tính.
export function readMsg(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const u32 = (at) => view.getUint32(at, true);
  if (buffer.byteLength < 512 || u32(0) !== 0xe011cfd0) throw new Error('Không phải tệp .msg hợp lệ.');
  const size = 1 << view.getUint16(30, true);
  const mini = 1 << view.getUint16(32, true);
  const cutoff = u32(56);
  const at = (sector) => (sector + 1) * size;
  const END = 0xfffffffa;

  const fatSectors = [];
  for (let i = 0; i < 109; i += 1) if (u32(76 + i * 4) < END) fatSectors.push(u32(76 + i * 4));
  for (let next = u32(68), n = 0; next < END && n < u32(72); n += 1) {
    for (let i = 0; i < size / 4 - 1; i += 1) if (u32(at(next) + i * 4) < END) fatSectors.push(u32(at(next) + i * 4));
    next = u32(at(next) + size - 4);
  }
  const fat = fatSectors.flatMap((s) => Array.from({ length: size / 4 }, (_, i) => u32(at(s) + i * 4)));

  const chain = (start, table) => {
    const out = [];
    for (let s = start; s < END && out.length <= table.length; s = table[s]) out.push(s);
    return out;
  };
  const join = (parts, length) => {
    const out = new Uint8Array(length);
    let done = 0;
    for (const p of parts) {
      if (done >= length) break;
      out.set(p.subarray(0, length - done), done);
      done += p.length;
    }
    return out;
  };
  const big = (start, length) => join(chain(start, fat).map((s) => bytes.subarray(at(s), at(s) + size)), length);

  const dirSectors = chain(u32(48), fat);
  const dir = big(u32(48), dirSectors.length * size);
  const d = new DataView(dir.buffer);
  const utf16 = new TextDecoder('utf-16le');
  const entry = (i) => {
    const o = i * 128;
    return {
      name: utf16.decode(dir.subarray(o, o + Math.max(0, d.getUint16(o + 64, true) - 2))),
      left: d.getUint32(o + 68, true), right: d.getUint32(o + 72, true), child: d.getUint32(o + 76, true),
      start: d.getUint32(o + 116, true), length: d.getUint32(o + 120, true),
    };
  };
  const root = entry(0);
  const miniStream = big(root.start, root.length);
  const miniChain = chain(u32(60), fat);
  const miniFat = miniChain.flatMap((s) => Array.from({ length: size / 4 }, (_, i) => u32(at(s) + i * 4)));
  const data = (e) => (e.length >= cutoff
    ? big(e.start, e.length)
    : join(chain(e.start, miniFat).map((s) => miniStream.subarray(s * mini, (s + 1) * mini)), e.length));

  const children = (parent) => {
    const out = new Map();
    const stack = [parent.child];
    const seen = new Set();
    while (stack.length) {
      const i = stack.pop();
      if (i >= dir.length / 128 || seen.has(i)) continue;
      seen.add(i);
      const e = entry(i);
      out.set(e.name, e);
      stack.push(e.left, e.right);
    }
    return out;
  };
  const prop = (map, id) => {
    const wide = map.get(`__substg1.0_${id}001F`);
    if (wide) return utf16.decode(data(wide)).replace(/\0+$/, '');
    const narrow = map.get(`__substg1.0_${id}001E`);
    return narrow ? new TextDecoder().decode(data(narrow)).replace(/\0+$/, '') : '';
  };

  const top = children(root);
  let body = prop(top, '1000');
  const html = top.get('__substg1.0_10130102');
  if (!body && html) {
    body = unescapeXml(new TextDecoder().decode(data(html))
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>|<\/(p|div|tr|li)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' '));
  }

  // Ngày gửi nằm trong luồng thuộc tính: đầu 32 byte, mỗi thuộc tính 16 byte.
  let sentAt = null;
  const props = top.get('__properties_version1.0');
  if (props) {
    const p = data(props);
    const pv = new DataView(p.buffer);
    for (let o = 32; o + 16 <= p.length; o += 16) {
      if (pv.getUint32(o, true) !== 0x00390040) continue;
      sentAt = new Date(Number(pv.getBigUint64(o + 8, true) / 10000n - 11644473600000n));
    }
  }

  const attachments = [...top].filter(([name]) => name.startsWith('__attach_version1.0_')).map(([, e]) => {
    const inner = children(e);
    return prop(inner, '3707') || prop(inner, '3704') || prop(inner, '3001');
  }).filter(Boolean);

  const email = prop(top, '5D01') || prop(top, '0C1F');
  const sender = prop(top, '0C1A');
  return {
    subject: prop(top, '0037'),
    from: email.includes('@') && email !== sender ? `${sender} <${email}>`.trim() : sender,
    to: prop(top, '0E04'), cc: prop(top, '0E03'), sentAt, body: body.trim(), attachments,
  };
}
