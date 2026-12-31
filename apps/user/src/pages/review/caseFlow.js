import { PART_LABEL } from '../../review';

const PART_STATE = { DAT: 'done', BO_SUNG: 'returned', TU_CHOI: 'rejected', DA_DONG: 'cancelled' };

// Tiến trình của hồ sơ rà soát, cùng dạng với phiếu dự toán để dùng chung cột tiến trình.
export function caseSteps(item) {
  const signed = item.status === 'DA_KY_DUYET' || item.status === 'HOAN_TAT';
  const passed = item.status === 'DAT_YEU_CAU';
  const closing = item.status === 'CHO_CHOT' || item.status === 'CHO_VENDOR';
  const sent = ['CHO_DUYET', 'DAT_YEU_CAU', 'DA_KY_DUYET', 'HOAN_TAT', 'KHONG_DUYET'].includes(item.status);
  const attached = Boolean(item.signedFiles);
  const ended = ['TU_CHOI', 'DA_HUY', 'DA_GOP'].includes(item.status);
  const parts = item.parts.map((p) => ({
    key: p.id, name: `Rà soát ${PART_LABEL[p.part] || p.part}`, state: PART_STATE[p.status] || (ended ? 'cancelled' : 'current'),
    at: [...item.decisions].reverse().find((d) => d.part === p.part && d.valid)?.at, dueAt: p.dueAt,
    people: p.assigneeName ? [p.assigneeName] : [],
  }));
  if (!parts.length) parts.push({ key: 'classify', name: 'Phân loại hồ sơ', state: ended ? 'cancelled' : 'current', people: [] });
  const sign = [
    { key: 'sign', name: 'Ký theo thẩm quyền', state: signed || item.status === 'KHONG_DUYET' || (passed && attached) ? 'done' : passed ? 'current' : 'todo', people: [] },
    { key: 'confirm', name: 'FAD xác nhận', state: signed ? 'done' : item.status === 'KHONG_DUYET' ? 'rejected' : passed && attached ? 'current' : 'todo', at: item.signing?.confirmedAt, people: item.signing ? [item.signing.confirmedByName] : [] },
  ];
  // Duyệt trên hệ thống: hiện từng bước của luồng thay cho phần ký.
  let approval = sign;
  if (item.approvalSteps?.length) {
    approval = item.approvalSteps.map((s) => ({
      key: `approval-${s.id}`, name: s.name, state: s.state, at: s.actedAt, dueAt: s.dueAt,
      people: s.actorName ? [s.actorName] : s.people,
    }));
  } else if (item.approvalMode === 'SYSTEM') {
    approval = [{ key: 'approval', name: 'Phê duyệt trên hệ thống', state: ended ? 'cancelled' : 'todo', people: [] }];
  }
  // Hợp đồng duyệt trên hệ thống còn bước bản ký cuối.
  if (approval !== sign && item.docType !== 'TO_TRINH' && !ended) {
    const complete = item.status === 'HOAN_TAT';
    approval = [...approval, {
      key: 'final', name: 'Đính bản ký, FAD xác nhận', state: complete ? 'done' : item.finalCopy ? 'current' : 'todo',
      at: item.signing?.confirmedAt, people: item.signing ? [item.signing.confirmedByName] : [],
    }];
  }
  return [
    { key: 'submit', name: 'Lập và gửi hồ sơ', state: 'done', at: item.createdAt, people: item.requesterName ? [item.requesterName] : [] },
    ...parts,
    { key: 'close', name: 'Chốt bản và trình duyệt', state: sent ? 'done' : ended ? 'cancelled' : closing ? 'current' : 'todo', people: closing && item.requesterName ? [item.requesterName] : [] },
    ...approval,
  ];
}
