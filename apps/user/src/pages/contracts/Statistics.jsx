// Bảng thống kê hợp đồng, phụ lục; nút xuất ghi mỗi trường một cột.
import { Link } from 'react-router-dom';
import { money } from '../../api';
import { DataTable, downloadCsv } from '../../ui';
import { FORM, PARTY, REVIEWED } from './fields';

const TONE = { PORTAL: 'APPROVED', OUTSIDE: 'APPROVED', IN_PROGRESS: 'IN_PROGRESS', NONE: 'PENDING' };
const KIND = { HOP_DONG: 'Hợp đồng', PHU_LUC: 'Phụ lục' };
const day = (s) => (s ? s.split('-').reverse().join('/') : '');
const two = (first, second) => <>{first || '-'}<br /><small className="muted">{second || '-'}</small></>;

// [tiêu đề, lấy giá trị]
const EXPORT = [
  ['Số hợp đồng', (c) => c.contractNumber], ['Số phụ lục', (c) => c.appendixNumber], ['Loại', (c) => KIND[c.kind]],
  ['Tên hợp đồng', (c) => c.title], ['Nhà cung cấp', (c) => c.supplierName], ['Loại đối tác', (c) => PARTY[c.partyType]],
  ['Người đại diện ký HSC', (c) => c.signerHsc], ['Người đại diện ký đối tác', (c) => c.signerPartner], ['Rà soát', (c) => REVIEWED[c.reviewed]],
  ['Hồ sơ rà soát', (c) => c.caseCode], ['Hình thức', (c) => FORM[c.form]], ['Nội dung hàng hóa, dịch vụ', (c) => c.content],
  ['Mã L8', (c) => c.l8Codes.join(', ')], ['Mã L10', (c) => c.l10Codes.join(', ')], ['Khối, Phòng ban', (c) => c.division],
  ['Người phụ trách', (c) => c.ownerName], ['Giá trị', (c) => c.amount], ['Tiền tệ', (c) => c.currency], ['Đã trả', (c) => c.pay.paid],
  ['Ngày ký', (c) => day(c.signedDate)], ['Ngày hiệu lực', (c) => day(c.startDate)], ['Ngày hết hiệu lực', (c) => day(c.endDate)],
  ['Tự gia hạn', (c) => (c.autoRenew ? 'Có' : 'Không')],
];

export default function Statistics({ rows, actions }) {
  const columns = [
    {
      key: 'number', label: 'Số hợp đồng / phụ lục', value: (c) => `${c.contractNumber} ${c.appendixNumber}`,
      render: (c) => {
        const number = c.contractNumber || 'Chưa gắn hợp đồng';
        return (
          <>
            {c.caseId ? <Link to={`/review/cases/${c.caseId}`}>{number}</Link> : <b>{number}</b>}
            <br /><small className="muted">{c.appendixNumber ? `Phụ lục ${c.appendixNumber}` : c.title}</small>
          </>
        );
      },
    },
    { key: 'party', label: 'Đối tác', value: (c) => c.supplierName || '-', render: (c) => two(c.supplierName, PARTY[c.partyType]) },
    { key: 'signer', label: 'Người ký HSC / đối tác', value: (c) => `${c.signerHsc || '-'} / ${c.signerPartner || '-'}`, render: (c) => two(c.signerHsc, c.signerPartner) },
    { key: 'content', label: 'Hình thức, nội dung', wrap: true, value: (c) => `${FORM[c.form] || '-'} ${c.content || ''}`, render: (c) => two(FORM[c.form], c.content) },
    { key: 'codes', label: 'Mã L8 / L10', value: (c) => `${c.l8Codes.join(', ')} ${c.l10Codes.join(', ')}`, render: (c) => two(c.l8Codes.join(', '), c.l10Codes.join(', ')) },
    { key: 'amount', label: 'Giá trị', num: true, value: (c) => c.amount, render: (c) => two(money(c.amount), c.currency) },
    { key: 'reviewed', label: 'Rà soát', value: (c) => REVIEWED[c.reviewed], render: (c) => <span className={`badge ${TONE[c.reviewed]}`}>{REVIEWED[c.reviewed]}</span> },
  ];
  const exportAll = () => downloadCsv('thong-ke-hop-dong', EXPORT.map(([h]) => h), rows.map((c) => EXPORT.map(([, pick]) => pick(c) ?? '')));
  return (
    <DataTable columns={columns} rows={rows} rowKey="key" actions={actions} empty="Chưa có hợp đồng nào."
      filters={<button type="button" className="outline" disabled={!rows.length} data-why="Không có hợp đồng nào để xuất." onClick={exportAll}>Xuất đầy đủ các trường</button>} />
  );
}
