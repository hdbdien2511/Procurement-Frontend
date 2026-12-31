// Quy tắc của tab Roadmap, tách khỏi màn hình để chuông ở thanh trên dùng chung.

// Chủ dự án còn phải làm: tệp ghi việc cần làm, việc chưa xong và chưa bấm "Đã làm".
export const isMine = (t) => !!t.need && t.status !== 'DONE' && !t.mark;
// Agent kẹt: bị chặn, hoặc đang chờ mà chủ dự án chưa báo đã làm.
export const isStuck = (t) => t.status === 'BLOCKED' || (t.status === 'WAITING' && !t.mark);

export function stageProgress(tasks) {
  const stages = new Map();
  for (const t of tasks) {
    const name = t.stage || 'Chưa xếp giai đoạn';
    const s = stages.get(name) || { name, done: 0, total: 0 };
    s.total += 1;
    if (t.status === 'DONE') s.done += 1;
    stages.set(name, s);
  }
  return [...stages.values()];
}

export function promptFor(t, statusLabel) {
  return [
    `Làm tiếp việc ${t.code}: ${t.title}`,
    `Giai đoạn: ${t.stage || 'chưa xếp'}`,
    `Trạng thái hiện tại: ${statusLabel}`,
    `Còn thiếu: ${t.missing || 'chưa ghi'}`,
    t.need && `Việc chủ dự án cần làm: ${t.need}`,
    t.mark && 'Chủ dự án báo đã làm việc trên. Kiểm lại bằng chứng trước khi đổi trạng thái.',
    `Bằng chứng đã có: ${t.evidence || 'chưa có'}`,
    '',
    'Quy tắc:',
    '- Xong việc thì cập nhật ngay docs/03-san-pham/roadmap.md, cả bảng việc ở mục 6, kèm bằng chứng.',
    '- Cần chủ dự án trả lời, thiếu tài khoản, hoặc test đỏ 3 lần: dừng, ghi "Chờ bạn" hoặc "Bị chặn" kèm lý do.',
    '- Không ghi "Xong" khi chưa có bằng chứng.',
  ].filter((line) => line !== false && line !== null && line !== undefined).join('\n');
}
