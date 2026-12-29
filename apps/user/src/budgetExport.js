// Xuất dòng ngân sách của phiếu theo đúng cột mẫu nạp, mỗi dòng một tháng, để sửa rồi nhập lại được.
import { COLUMNS } from './budgetTemplate';
import { downloadCsv } from './ui';

export function exportPlan(plan) {
  const extra = [...new Set(plan.lines.flatMap((l) => Object.keys(l.attributes || {})))];
  const rows = plan.lines.flatMap((l) => {
    // Dòng không chia tháng ghi vào tháng 1.
    const months = l.months || [l.originalAmount ?? l.amount];
    return months.map((amount, i) => ({
      owner: l.expenseType === 'NEW' ? `${plan.division}_New` : plan.division,
      budgetLevel: l.budgetLevel || '',
      costCode: l.costCode,
      costName: l.costName || '',
      date: `01/${String(i + 1).padStart(2, '0')}/${plan.year}`,
      amount,
      costCenter: l.costCenter,
      projectCode: l.projectCode || '',
      currency: l.currency || 'VND',
      attributes: l.attributes || {},
    })).filter((r) => r.amount > 0);
  });
  downloadCsv(
    `phieu-${plan.id}-${plan.division}-${plan.year}`,
    [...COLUMNS.map((c) => c.header), ...extra],
    rows.map((r) => [...COLUMNS.map((c) => r[c.key]), ...extra.map((name) => r.attributes[name] || '')]),
  );
}

// Đọc tệp theo mẫu thành dòng ngân sách của đúng Phòng ban và năm của phiếu.
export function linesForPlan(parsed, plan) {
  if (parsed.errors.length) throw new Error(`Tệp có lỗi ở dòng ${parsed.errors[0].row}: ${parsed.errors[0].message}`);
  if (!parsed.lines.length || parsed.lines.some((l) => l.division !== plan.division || l.year !== plan.year)) {
    throw new Error('Tệp phải chỉ gồm dòng của đúng Phòng ban và năm của phiếu này.');
  }
  return parsed.lines.map((l) => ({
    costCode: l.costCode,
    costCenter: l.costCenter,
    projectCode: l.projectCode || null,
    currency: l.currency,
    expenseType: l.expenseType,
    months: l.months,
    amount: Math.round(l.months.reduce((s, m) => s + m, 0) * 100) / 100,
    attributes: l.attributes,
  }));
}
