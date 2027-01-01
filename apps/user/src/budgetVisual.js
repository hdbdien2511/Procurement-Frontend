// Hình minh họa cho từng bước trong budgetHelp.js, cùng thứ tự: [vị trí trên màn, icon, nhãn nút].
export default {
  '/budget-cycles': {
    icon: 'history',
    fad: [
      ['top', 'plus', '+ Tạo kỳ ngân sách'],
      ['card', 'clock', 'Sửa hạn và ngưỡng'],
      ['card', 'upload', 'Nạp thực chi'],
      ['top', 'clip', 'Mẫu và hướng dẫn'],
      ['window', 'pencil', 'Tạo bản nháp'],
      ['window', 'megaphone', 'Trình phát hành'],
      ['table', 'eye', 'Tổng quan kỳ ngân sách'],
      ['card', 'lock', 'Khóa kỳ'],
    ],
    approver: [
      ['card', 'eye', 'Xem và duyệt phát hành'],
      ['window', 'file', 'Mở phiếu'],
      ['window', 'check', 'Duyệt phát hành'],
    ],
  },
  '/plans': {
    icon: 'file',
    leader: [
      ['table', 'bell', 'Chờ bạn'],
      ['table', 'pencil', 'Sửa'],
      ['card', 'users', 'Giao việc'],
    ],
    staff: [
      ['table', 'users', 'Việc được giao'],
      ['card', 'check', 'Nộp phần của tôi'],
    ],
    creator: [
      ['top', 'plus', '+ Lập phiếu mới'],
      ['table', 'history', 'Kế thừa'],
      ['table', 'trash', 'Xóa'],
    ],
    reviewer: [
      ['table', 'eye', 'Xem'],
      ['side', 'check', 'Xác nhận phê duyệt'],
    ],
  },
  '/plans/:id': {
    icon: 'pencil',
    staff: [
      ['table', 'eye', 'Phân công lập ngân sách'],
      ['card', 'plus', '+ Thêm dòng'],
      ['top', 'upload', 'Nạp file'],
      ['table', 'message', 'Diễn giải'],
      ['card', 'clip', 'Đính minh chứng'],
      ['top', 'check', 'Nộp phần của tôi'],
    ],
    leader: [
      ['card', 'download', 'Mẫu phát hành'],
      ['card', 'users', 'Giao việc'],
      ['table', 'undo', 'Trả lại'],
      ['card', 'pencil', 'Lưu thay đổi'],
      ['top', 'check', 'Gửi duyệt'],
      ['side', 'history', 'Lịch sử'],
    ],
    reviewer: [
      ['table', 'eye', 'Xem đủ cột'],
      ['card', 'pencil', 'Điều chỉnh số (FAD)'],
      ['side', 'check', 'Xác nhận phê duyệt'],
      ['side', 'undo', 'Trả lại / Yêu cầu bổ sung'],
    ],
    fad: [
      ['table', 'list', 'Tổng hợp ngân sách'],
      ['window', 'undo', 'Mở điều chỉnh'],
      ['top', 'download', 'Xuất Excel'],
    ],
  },
  '/consolidation': {
    icon: 'list',
    fad: [
      ['top', 'eye', 'Chọn Năm'],
      ['card', 'folder', 'Lập gói trình'],
      ['card', 'clip', 'Đính tài liệu trình'],
      ['window', 'check', 'Ghi nhận quyết định'],
      ['window', 'undo', 'Trả về'],
      ['top', 'check', 'Áp dụng chính thức'],
    ],
    senior: [
      ['card', 'eye', 'Gói trình'],
      ['window', 'check', 'Ghi nhận quyết định'],
    ],
    viewer: [
      ['table', 'download', 'Xuất tệp'],
    ],
  },
  '/import': {
    icon: 'upload',
    fad: [
      ['top', 'download', 'Tải file mẫu'],
      ['card', 'upload', 'Chọn tệp'],
      ['table', 'pencil', 'Sửa ô dữ liệu'],
      ['top', 'search', 'Kiểm tra'],
      ['window', 'check', 'Xác nhận nạp'],
    ],
  },
  '/adjustments': {
    icon: 'swap',
    maker: [
      ['top', 'plus', '+ Tạo đề nghị'],
      ['window', 'swap', 'Nguồn và Đích'],
      ['window', 'check', 'Gửi đề nghị'],
      ['table', 'flow', 'Lưu đồ'],
    ],
    approver: [
      ['table', 'check', 'Duyệt'],
    ],
  },
  '/control': {
    icon: 'gauge',
    all: [
      ['top', 'search', 'Bộ lọc'],
      ['table', 'gauge', 'Còn lại'],
      ['table', 'download', 'Cấu hình cột'],
    ],
  },
  '/ledger': {
    icon: 'history',
    all: [
      ['top', 'search', 'Tìm kiếm'],
      ['table', 'eye', 'Loại và Số tiền'],
    ],
  },
};
