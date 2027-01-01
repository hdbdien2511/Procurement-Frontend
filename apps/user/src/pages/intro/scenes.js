// Lời thoại văn phong tài chính, chỉ nêu chức năng đã có. Số liệu, tên đều minh họa.
// Mỗi phần: lines là câu đọc kiêm phụ đề; views là khung hình ở từng câu ('chapter' là trang mở phần,
// còn lại là khóa của FRAMES trong Screen.jsx); color là màu nhấn của phần.
export const SCENES = [
  {
    kind: 'cover', label: 'Tổng quan', title: 'Hệ thống mua sắm điện tử',
    lines: [
      'Hệ thống mua sắm điện tử của HSC quản lý thống nhất ngân sách, cam kết chi, nhà cung cấp và hợp đồng.',
      'Mỗi khoản chi được đối chiếu với dự toán đã phê duyệt, theo đúng thẩm quyền và có hồ sơ để kiểm tra.',
      'Sau đây là năm phần công việc chính, từ lập ngân sách đến quản trị và tuân thủ.',
    ],
  },
  {
    kind: 'part', label: 'Ngân sách', no: '01', title: 'Lập và phê duyệt ngân sách', color: '#1E5EFF', icon: 'wallet',
    keys: ['Kỳ ngân sách', 'Dự toán đơn vị', 'Phê duyệt', 'Phát hành'],
    lines: [
      'Phần thứ nhất, lập và phê duyệt ngân sách.',
      'Tài chính mở kỳ ngân sách, quy định thời hạn và giao mã chi phí cho từng đơn vị.',
      'Các đơn vị lập dự toán theo mã chi phí và dự án, đối chiếu với thực chi của năm trước.',
      'Khoản biến động vượt ngưỡng quy định phải được thuyết minh.',
      'Tài liệu giải trình được đính kèm ngay trên phiếu dự toán.',
      'Dự toán được rà soát, phê duyệt theo từng cấp thẩm quyền.',
      'Tài chính hợp nhất số liệu toàn công ty và lập bộ hồ sơ trình Tổng Giám đốc, Hội đồng Quản trị, Đại hội đồng Cổ đông.',
      'Ngân sách được áp dụng chính thức kèm văn bản phê duyệt, thông báo gửi đến các đơn vị.',
      'Mỗi lần điều chỉnh tạo một phiên bản mới, phiên bản cũ vẫn được lưu để đối chiếu.',
    ],
    views: ['chapter', 'cycle', 'compare', 'variance', 'attach', 'approval', 'packages', 'publish', 'versioning'],
  },
  {
    kind: 'part', label: 'Chi tiêu', no: '02', title: 'Kiểm soát chi tiêu', color: '#0D9488', icon: 'gauge',
    keys: ['Giữ chỗ', 'Chặn vượt', 'Điều chuyển', 'Theo dõi'],
    lines: [
      'Phần thứ hai, kiểm soát chi tiêu.',
      'Khi phát sinh đề nghị mua sắm, hệ thống giữ chỗ ngân sách trên đúng dòng dự toán.',
      'Đề nghị vượt số dư khả dụng không được ghi nhận.',
      'Việc bổ sung hoặc điều chuyển ngân sách phải được phê duyệt.',
      'Mọi biến động được lưu trong sổ theo dõi, làm cơ sở đối chiếu số dư.',
      'Bảng theo dõi trình bày thực chi, giữ chỗ và số còn lại của từng đơn vị.',
    ],
    views: ['chapter', 'reserve', 'request', 'transfer', 'ledger', 'dashboard'],
  },
  {
    kind: 'part', label: 'Nhà cung cấp', no: '03', title: 'Quản lý nhà cung cấp', color: '#0284C7', icon: 'building',
    keys: ['Hồ sơ', 'Đánh giá', 'Danh sách năm'],
    lines: [
      'Phần thứ ba, quản lý nhà cung cấp.',
      'Hồ sơ nhà cung cấp được lập mới hoặc nhập từ Excel, và phải được phê duyệt trước khi sử dụng.',
      'Bộ tiêu chí và trọng số đánh giá được thiết lập theo từng nhóm, từng năm.',
      'Nhà cung cấp được đánh giá định kỳ, Tài chính chấm phần điểm của mình.',
      'Danh sách nhà cung cấp sử dụng trong năm do Ban mua sắm biểu quyết thông qua.',
    ],
    views: ['chapter', 'profile', 'criteria', 'suppliers', 'annual'],
  },
  {
    kind: 'part', label: 'Hợp đồng', no: '04', title: 'Rà soát và theo dõi hợp đồng', color: '#4F46E5', icon: 'file',
    keys: ['Tiếp nhận', 'Rà soát', 'Phê duyệt', 'Theo dõi'],
    lines: [
      'Phần thứ tư, rà soát và theo dõi hợp đồng.',
      'Tờ trình và hợp đồng được tiếp nhận trên hệ thống, xếp vào hàng chờ theo thời hạn xử lý.',
      'Tài chính và Pháp chế rà soát trên cùng một hồ sơ, có quy tắc kiểm tra gợi ý điểm cần lưu ý.',
      'Người rà soát chỉnh sửa trực tiếp trên Word và trao đổi ngay trên hồ sơ.',
      'Các phiên bản được lưu và đối chiếu.',
      'Hồ sơ đạt yêu cầu được trình phê duyệt ngay trên hệ thống.',
      'Sau khi ký, hệ thống theo dõi thời hạn hiệu lực và nghĩa vụ thanh toán sáu tháng tới.',
      'Hợp đồng sắp hết hạn hoặc tự gia hạn đều được nhắc trước.',
      'Việc đính chính dữ liệu hợp đồng cũng phải qua phê duyệt.',
    ],
    views: ['chapter', 'queue', 'review', 'discuss', 'versions', 'signoff', 'contracts', 'remind', 'correction'],
  },
  {
    kind: 'part', label: 'Quản trị', no: '05', title: 'Quản trị và tuân thủ', color: '#059669', icon: 'lock',
    keys: ['Phân quyền', 'Luồng duyệt', 'Ủy quyền', 'Truy vết'],
    lines: [
      'Phần cuối cùng, quản trị và tuân thủ.',
      'Quyền truy cập và phê duyệt được phân theo vai trò.',
      'Luồng phê duyệt được cấu hình theo từng loại hồ sơ, từng khối và phòng ban.',
      'Việc ủy quyền có thời hạn.',
      'Nhật ký truy vết ghi nhận người thực hiện, nội dung và thời điểm, phục vụ kiểm soát nội bộ và kiểm toán.',
    ],
    views: ['chapter', 'roles', 'flows', 'delegation', 'audit'],
  },
  {
    kind: 'cover', label: 'Kết', title: 'Minh bạch, đúng thẩm quyền',
    lines: [
      'Một hệ thống, một nguồn số liệu, mọi quyết định đều đối chiếu được.',
      'Mời Anh, Chị đăng nhập để bắt đầu làm việc.',
    ],
  },
];
