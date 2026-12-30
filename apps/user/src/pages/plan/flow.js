// Ghép bước lập, các bước rà soát và bước ký thành một tiến trình dùng chung.
export const day = (v) => new Date(v).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const dayTime = (v) => `${day(v)} ${new Date(v).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
export const finished = (status) => ['APPROVED', 'ACTIVE'].includes(status);

export function progress(d, route) {
  if (!route || route.problem) return [];
  const o = route.options || {};
  const preview = ['DRAFT', 'RETURNED'].includes(d.status);
  const steps = [{
    key: 'prepare', name: o.prepareName || 'Lập và gửi hồ sơ', state: preview ? 'current' : 'done',
    at: preview ? null : d.submittedAt, role: o.creatorRole, people: d.createdByName ? [d.createdByName] : [],
  }];
  for (const s of route.steps) {
    steps.push({
      key: s.id, name: s.name, state: preview ? 'todo' : s.state, at: s.actedAt, dueAt: s.dueAt, slaDays: s.slaDays,
      role: s.role, roleName: s.roleName, mine: s.mine,
      people: s.actorName ? [`${s.actorName}${s.onBehalfName ? ` (thay ${s.onBehalfName})` : ''}`] : s.people,
    });
  }
  if (o.approval !== 'SYSTEM') {
    steps.push({
      key: 'sign', name: o.approveName || 'Phê duyệt bằng bản ký', role: o.confirmRole,
      state: finished(d.status) ? 'done' : d.status === 'CHO_KY' ? 'current' : 'todo',
      at: finished(d.status) ? d.approvedAt : null,
      people: route.signers?.actorName ? [route.signers.actorName] : route.signers?.people || [],
    });
  }
  return steps;
}
