// Khung "Việc của bạn lúc này": nói đúng việc kế tiếp theo trạng thái phiếu và quyền của người đang xem.
function todo({ d, can, editable, restricted, myOpen, canAdjust, frozen }) {
  if (d.status === 'CANCELLED') return ['Phiếu đã hủy, bạn không cần làm gì.'];
  if (d.status === 'REJECTED') return ['Phiếu đã bị từ chối và kết thúc. Nếu vẫn cần ngân sách, vào màn Lập và duyệt phiếu để lập phiếu mới.'];
  if (d.status === 'ACTIVE') return ['Ngân sách đã có hiệu lực. Cần thay đổi thì lập đề nghị ở màn Điều chỉnh, bổ sung.'];
  if (d.status === 'APPROVED') {
    return can('budget_plan.apply')
      ? ['Vào màn Tổng hợp ngân sách, lập gói trình cấp cao rồi áp dụng chính thức.', 'Nếu số chưa đúng, bấm Mở điều chỉnh ở cột Phê duyệt và ghi lý do.']
      : ['Phiếu đã duyệt. Bạn không cần làm gì, FAD sẽ trình cấp cao và áp dụng.'];
  }
  if (d.status === 'CHO_KY') {
    return d.canUploadSigned
      ? ['Đính bản đã ký đủ chữ ký bằng nút Ký duyệt bằng bản ký ở cột Phê duyệt.']
      : ['Phiếu đang chờ bản ký. Bạn không cần làm gì.'];
  }
  if (d.status === 'PENDING') {
    if (!d.canDecide) return ['Phiếu đang chờ người khác xử lý. Xem tên người phụ trách ở cột Phê duyệt.'];
    return [
      'Xem tổng tiền, từng dòng, diễn giải và tệp minh chứng.',
      ...(canAdjust ? ['Cần sửa số thì bấm Điều chỉnh số (FAD) ở đầu màn.'] : []),
      'Đạt: bấm Xác nhận phê duyệt (hoặc Đồng ý) ở cột Phê duyệt.',
      'Chưa đạt: ghi Nhận xét rồi bấm Trả lại / Yêu cầu làm rõ.',
    ];
  }
  if (d.fadDraft) return ['Điền số vào các dòng rồi bấm Lưu thay đổi.', 'Sang màn Kỳ ngân sách để phát hành cho Phòng ban.'];
  if (frozen) return ['Kỳ đã khóa, bạn chỉ xem được.'];
  if (restricted) {
    return editable && myOpen.length
      ? ['Nhập số cho phần được giao và ghi diễn giải.', 'Đính minh chứng nếu có.', 'Bấm Lưu thay đổi, rồi bấm Nộp phần của tôi ở bảng phân công.']
      : ['Bạn đã nộp phần của mình. Muốn sửa thì nhờ GĐNV/TPNV bấm Trả lại.'];
  }
  if (!editable || !can('budget_plan.edit')) return ['Phiếu đang được soạn. Bạn chưa cần làm gì.'];
  return [
    ...(d.status === 'RETURNED' ? ['Mở Lịch sử ở khung tiến trình để đọc lý do trả lại.'] : []),
    ...(can('budget_plan.assign') ? ['Giao việc cho cấp dưới ở bảng Phân công lập ngân sách (không bắt buộc).'] : []),
    'Nhập hoặc rà soát các dòng, ghi diễn giải, đính minh chứng.',
    'Bấm Lưu thay đổi.',
    'Bấm Gửi duyệt, đọc danh sách người duyệt rồi xác nhận.',
  ];
}

export default function PlanNext(props) {
  return (
    <div className="card next-step">
      <h3>Việc của bạn lúc này</h3>
      <ol className="help-steps">{todo(props).map((s) => <li key={s}><p>{s}</p></li>)}</ol>
    </div>
  );
}
