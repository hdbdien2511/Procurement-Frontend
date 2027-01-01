// Lời thoại văn phong tài chính, chỉ nêu chức năng đã có. Số liệu, tên đều minh họa.
// Mỗi phần: lines là câu đọc kiêm phụ đề; views là màn hình hiện ở từng câu (khóa của VIEWS);
// marks là dòng được làm nổi trên màn đó (-1 là không); points là ý chính, ý thứ i hiện từ câu thứ i.
export const SCENES = [
  {
    kind: 'cover', label: 'Tổng quan', title: 'Hệ thống mua sắm điện tử',
    points: ['Ngân sách', 'Cam kết chi', 'Nhà cung cấp', 'Hợp đồng'],
    lines: [
      'Hệ thống mua sắm điện tử của HSC quản lý thống nhất ngân sách, cam kết chi, nhà cung cấp và hợp đồng.',
      'Mỗi khoản chi được đối chiếu với dự toán đã phê duyệt, theo đúng thẩm quyền và có hồ sơ để kiểm tra.',
    ],
  },
  {
    kind: 'part', label: 'Ngân sách', no: '01', title: 'Lập và phê duyệt ngân sách',
    points: ['Dự toán theo mã chi phí, dự án', 'Thuyết minh biến động vượt ngưỡng', 'Phê duyệt theo cấp thẩm quyền'],
    lines: [
      'Các đơn vị lập dự toán theo mã chi phí và dự án, đối chiếu với thực chi của năm trước.',
      'Khoản biến động vượt ngưỡng quy định phải được thuyết minh.',
      'Dự toán được rà soát, phê duyệt theo từng cấp thẩm quyền, sau đó áp dụng chính thức kèm văn bản phê duyệt.',
    ],
    views: ['compare', 'compare', 'approval'],
    marks: [0, 1, 1],
  },
  {
    kind: 'part', label: 'Chi tiêu', no: '02', title: 'Kiểm soát chi tiêu',
    points: ['Giữ chỗ trên đúng dòng dự toán', 'Không vượt số dư khả dụng', 'Điều chuyển có phê duyệt', 'Sổ biến động để đối chiếu'],
    lines: [
      'Khi phát sinh đề nghị chi, hệ thống giữ chỗ ngân sách trên đúng dòng dự toán.',
      'Đề nghị vượt số dư khả dụng không được ghi nhận.',
      'Việc bổ sung hoặc điều chuyển ngân sách phải được phê duyệt.',
      'Mọi biến động được lưu trong sổ theo dõi, làm cơ sở đối chiếu số dư.',
    ],
    views: ['request', 'request', 'ledger', 'ledger'],
    marks: [-1, -1, 1, 3],
  },
  {
    kind: 'part', label: 'Nhà cung cấp', no: '03', title: 'Quản lý nhà cung cấp',
    points: ['Đánh giá theo tiêu chí có trọng số', 'Danh sách năm được biểu quyết'],
    lines: [
      'Hồ sơ nhà cung cấp được phê duyệt và đánh giá định kỳ theo tiêu chí có trọng số.',
      'Danh sách nhà cung cấp sử dụng trong năm do Ban mua sắm biểu quyết thông qua.',
    ],
    views: ['suppliers', 'annual'],
    marks: [0, 1],
  },
  {
    kind: 'part', label: 'Hợp đồng', no: '04', title: 'Rà soát và theo dõi hợp đồng',
    points: ['Tài chính, Pháp chế cùng rà soát', 'Lưu và đối chiếu phiên bản', 'Theo dõi hiệu lực và thanh toán'],
    lines: [
      'Tờ trình và hợp đồng được Tài chính và Pháp chế rà soát trên cùng một hồ sơ, theo thời hạn xử lý đã quy định.',
      'Các phiên bản được lưu và đối chiếu.',
      'Sau khi ký, hệ thống theo dõi thời hạn hiệu lực và nghĩa vụ thanh toán sáu tháng tới.',
    ],
    views: ['queue', 'versions', 'contracts'],
    marks: [1, 0, 0],
  },
  {
    kind: 'part', label: 'Quản trị', no: '05', title: 'Quản trị và tuân thủ',
    points: ['Phân quyền theo vai trò', 'Ủy quyền có thời hạn', 'Nhật ký truy vết'],
    lines: [
      'Quyền truy cập và phê duyệt được phân theo vai trò.',
      'Việc ủy quyền có thời hạn.',
      'Nhật ký truy vết ghi nhận người thực hiện, nội dung và thời điểm, phục vụ kiểm soát nội bộ và kiểm toán.',
    ],
    views: ['audit', 'audit', 'audit'],
    marks: [3, 2, 1],
  },
  {
    kind: 'cover', label: 'Kết', title: 'Minh bạch · Đúng thẩm quyền',
    points: ['Đối chiếu được', 'Truy vết được'],
    lines: ['Mời Anh, Chị đăng nhập để bắt đầu làm việc.'],
  },
];
