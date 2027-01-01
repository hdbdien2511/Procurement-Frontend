// Lời thuyết minh của phim giới thiệu. Chỉ nêu chức năng đã có; thêm cảnh thì kiểm lại với menu trong App.jsx.
// Mỗi câu trong lines là một lần đọc và một dòng phụ đề.
export const SCENES = [
  {
    icon: 'grid', title: 'HSC eProcurement', points: ['Ngân sách', 'Nhà cung cấp', 'Rà soát hồ sơ', 'Hợp đồng'],
    lines: [
      'Đây là eProcurement, hệ thống mua sắm của Công ty Chứng khoán Thành phố Hồ Chí Minh.',
      'Ngân sách, nhà cung cấp, tờ trình và hợp đồng nằm chung một nơi, trên trình duyệt.',
    ],
  },
  {
    icon: 'file', title: 'Lập ngân sách', points: ['Nạp từ Excel', 'So với thực chi', 'Giải trình chênh lệch'],
    lines: [
      'Dự toán của từng Phòng ban được lập ngay trên hệ thống, hoặc nạp từ tệp Excel theo mẫu.',
      'Số đề xuất đặt cạnh số thực chi để so sánh. Khoản chênh lệch lớn phải có giải trình.',
    ],
  },
  {
    icon: 'flow', title: 'Phê duyệt đúng thẩm quyền', points: ['Luồng cấu hình được', 'Ủy quyền', 'Tổng hợp và áp dụng'],
    lines: [
      'Hồ sơ đi đúng luồng đã cấu hình, mỗi bước có người chịu trách nhiệm.',
      'Vắng mặt thì ủy quyền. Tài chính tổng hợp toàn công ty rồi áp dụng ngân sách chính thức.',
    ],
  },
  {
    icon: 'gauge', title: 'Chặn vượt ngân sách', points: ['Số còn lại từng dòng', 'Giữ chỗ khi đề nghị chi', 'Lịch sử biến động'],
    lines: [
      'Khi đề nghị chi, hệ thống giữ chỗ trên đúng dòng ngân sách. Không đủ số dư thì không giữ được.',
      'Mỗi dòng còn bao nhiêu, ai vừa làm thay đổi, đều xem được ngay.',
    ],
  },
  {
    icon: 'building', title: 'Nhà cung cấp', points: ['Hồ sơ và phê duyệt', 'Chấm điểm theo tiêu chí', 'Danh sách năm'],
    lines: [
      'Nhà cung cấp có hồ sơ riêng, được phê duyệt và chấm điểm theo tiêu chí.',
      'Danh sách nhà cung cấp năm do các Phòng ban trình, Ban mua sắm biểu quyết.',
    ],
  },
  {
    icon: 'check', title: 'Rà soát tờ trình, hợp đồng', points: ['Tài chính và Pháp chế', 'So sánh phiên bản', 'Sửa trên Word'],
    lines: [
      'Tờ trình và hợp đồng được gửi qua một cổng chung để Tài chính và Pháp chế rà soát.',
      'Người rà soát trao đổi trên hồ sơ, sửa bằng Word, so sánh các phiên bản và theo dõi hạn xử lý.',
    ],
  },
  {
    icon: 'history', title: 'Theo dõi hợp đồng', points: ['Nhắc hạn', 'Gia hạn tự động', 'Rà soát hằng năm'],
    lines: [
      'Sau khi ký, hợp đồng được theo dõi tiếp. Hệ thống nhắc trước khi hết hạn.',
      'Hợp đồng tự gia hạn được đưa vào đợt rà soát hằng năm.',
    ],
  },
  {
    icon: 'lock', title: 'Rõ quyền, có dấu vết', points: ['Phân quyền theo vai trò', 'Nhật ký truy vết', 'Giao diện Việt, Anh'],
    lines: [
      'Ai được xem, được lập, được duyệt đều theo vai trò.',
      'Nhật ký truy vết ghi lại ai đã làm gì, lúc nào, phục vụ kiểm soát và kiểm toán.',
    ],
  },
  {
    icon: 'wallet', title: 'Giá trị mang lại', points: ['Minh bạch', 'Đúng thẩm quyền', 'Tra lại được'],
    lines: [
      'Bạn biết tiền còn bao nhiêu trước khi chi, biết hồ sơ đang nằm ở đâu, và tra lại được từng quyết định.',
      'Mời bạn đăng nhập để bắt đầu.',
    ],
  },
];
