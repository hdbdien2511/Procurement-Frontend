// Màn hình dựng lại theo cột và nút của ứng dụng, dùng khi chưa có ảnh chụp thật.
// Có ảnh: đặt tệp <khóa>.png vào src/assets/intro (ví dụ compare.png), video tự dùng ảnh thay bản dựng.
export const VIEWS = {
  compare: {
    tab: 'Ngân sách', title: 'Đối chiếu dự toán với thực chi', unit: 'Đơn vị: triệu đồng',
    head: ['Mã L8', 'Hạng mục', 'Thực chi', 'Đề xuất', 'Biến động', 'Thuyết minh'],
    rows: [
      ['6421', 'Phần mềm bản quyền', '1.200', '1.260', '+5,0%', ['gray', 'Không yêu cầu']],
      ['6422', 'Thuê máy chủ', '900', '1.170', '+30,0%', ['warn', 'Bắt buộc']],
      ['6425', 'Bảo trì thiết bị', '400', '380', '-5,0%', ['gray', 'Không yêu cầu']],
      ['6431', 'Dịch vụ dữ liệu', '-', '250', 'Mã mới', ['warn', 'Bắt buộc']],
    ],
  },
  approval: {
    tab: 'Ngân sách', title: 'Quá trình phê duyệt dự toán', action: 'Xác nhận phê duyệt',
    head: ['Bước', 'Người phụ trách', 'Quyết định'],
    rows: [
      ['Trưởng đơn vị', 'Người dùng 1', ['ok', 'Đã duyệt']],
      ['Giám đốc Khối', 'Người dùng 2', ['ok', 'Đã duyệt']],
      ['Tài chính tổng hợp', 'Người dùng 3', ['warn', 'Chờ duyệt']],
      ['Cấp phê duyệt cao nhất', 'CEO, HĐQT', ['gray', 'Chưa tới']],
    ],
  },
  request: {
    tab: 'Chi tiêu', title: 'Đề nghị chi', action: 'Lập yêu cầu và giữ chỗ',
    fields: [['Phòng ban', 'Phòng Công nghệ'], ['Mã chi phí (L8)', '6422 - Thuê máy chủ'], ['Giá trị (VND)', '450.000.000'], ['Số dư khả dụng', '300.000.000']],
    alert: 'Số dư ngân sách khả dụng không đủ cho yêu cầu này. Vui lòng tạo đề nghị điều chuyển hoặc bổ sung ngân sách.',
  },
  ledger: {
    tab: 'Chi tiêu', title: 'Lịch sử biến động ngân sách', unit: 'Đơn vị: triệu đồng',
    head: ['Thời điểm', 'Dòng', 'Loại', 'Số tiền', 'Hồ sơ'],
    rows: [
      ['02/01 09:12', '6422', ['info', 'Tạm giữ'], '250', 'YC-118'],
      ['02/01 10:05', '6422', ['ok', 'Điều chỉnh tăng'], '300', 'DC-031'],
      ['02/01 14:40', '6425', ['gray', 'Hoàn trả'], '40', 'YC-097'],
      ['02/01 16:20', '6421', ['warn', 'Thực chi'], '320', 'TT-210'],
    ],
  },
  suppliers: {
    tab: 'Nhà cung cấp', title: 'Hồ sơ nhà cung cấp', action: '+ Tạo hồ sơ NCC',
    head: ['Tên pháp lý', 'Nhóm', 'Điểm', 'Hạng', 'Trạng thái'],
    rows: [
      ['Nhà cung cấp A', 'Công nghệ', '92', 'A', ['ok', 'Đã duyệt']],
      ['Nhà cung cấp B', 'Văn phòng', '78', 'B', ['ok', 'Đã duyệt']],
      ['Nhà cung cấp C', 'Truyền thông', '-', '-', ['warn', 'Chờ duyệt']],
      ['Nhà cung cấp D', 'Công nghệ', '61', 'C', ['ok', 'Đã duyệt']],
    ],
  },
  annual: {
    tab: 'Nhà cung cấp', title: 'Danh sách nhà cung cấp năm', action: 'Gửi rà soát',
    head: ['Nhóm dịch vụ', 'Nhà cung cấp', 'Chi tiết dịch vụ', 'Trạng thái'],
    rows: [
      ['Hạ tầng', 'Nhà cung cấp A', 'Thuê máy chủ', ['ok', 'Đã rà soát']],
      ['Văn phòng', 'Nhà cung cấp B', 'Văn phòng phẩm', ['info', 'Đang biểu quyết']],
      ['Truyền thông', 'Nhà cung cấp C', 'Tổ chức sự kiện', ['warn', 'Trình bổ sung']],
    ],
  },
  queue: {
    tab: 'Rà soát hồ sơ', title: 'Hàng chờ rà soát', action: 'Nhận & Mở',
    head: ['Hồ sơ', 'Loại', 'Người đề xuất', 'Hạn xử lý', 'Trạng thái'],
    rows: [
      ['TT-2027-014', 'Tờ trình', 'Người dùng 4', 'Còn 2 ngày', ['info', 'Đang rà soát']],
      ['HD-2027-008', 'Hợp đồng', 'Người dùng 5', 'Còn 4 giờ', ['warn', 'Chờ nhận']],
      ['PL-2027-003', 'Phụ lục', 'Người dùng 6', 'Quá hạn 1 ngày', ['bad', 'Quá hạn']],
    ],
  },
  versions: {
    tab: 'Rà soát hồ sơ', title: 'Đối chiếu phiên bản hợp đồng', action: 'Kết luận',
    head: ['Điều khoản', 'Bản nộp đầu', 'Bản đã sửa', 'Góp ý'],
    rows: [
      ['Thanh toán', 'Tạm ứng 50%', 'Tạm ứng 30%', ['info', 'Tài chính']],
      ['Phạt chậm tiến độ', 'Không quy định', 'Có quy định', ['info', 'Pháp chế']],
      ['Thời hạn', '12 tháng', '12 tháng', ['gray', 'Không đổi']],
    ],
  },
  contracts: {
    tab: 'Rà soát hồ sơ', title: 'Theo dõi hợp đồng', action: 'Nhập từ Excel',
    head: ['Hợp đồng', 'Nhà cung cấp', 'Hết hiệu lực', 'Cảnh báo'],
    rows: [
      ['HD-2026-031', 'Nhà cung cấp A', '31/01/2027', ['bad', 'Còn 29 ngày']],
      ['HD-2026-017', 'Nhà cung cấp B', '15/03/2027', ['warn', 'Sắp đến hạn']],
      ['HD-2025-102', 'Nhà cung cấp D', 'Tự gia hạn', ['info', 'Rà soát năm']],
    ],
  },
  audit: {
    tab: 'Hệ thống', title: 'Nhật ký truy vết',
    head: ['Thời điểm', 'Người thực hiện', 'Thao tác', 'Đối tượng'],
    rows: [
      ['02/01 09:12', 'Người dùng 4', ['info', 'Tạm giữ'], 'Dòng ngân sách 6422'],
      ['02/01 10:05', 'Người dùng 2', ['ok', 'Phê duyệt'], 'Phiếu dự toán #1024'],
      ['02/01 11:30', 'Người dùng 1', ['gray', 'Ủy quyền'], 'Đến ngày 05/01/2027'],
      ['02/01 15:00', 'Quản trị', ['warn', 'Đổi vai trò'], 'Người dùng 6'],
    ],
  },
};
