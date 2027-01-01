// Kịch bản "Hành trình một khoản mua": theo một yêu cầu thuê máy chủ từ đầu đến cuối. Số liệu, tên đều minh họa.
// Mỗi hồi: lines là câu đọc kiêm phụ đề, big là chữ lớn trên màn cho từng câu (rỗng thì không hiện),
// budget là số còn lại của dòng ngân sách (triệu đồng) theo từng câu.
export const SCENES = [
  {
    kind: 'chaos', label: 'Vấn đề', title: 'Thứ Hai, 8 giờ sáng',
    lines: [
      'Thứ Hai, tám giờ sáng. Hợp đồng thuê máy chủ sắp hết hạn.',
      'Ngân sách còn đủ không? Ai là người duyệt? Bản hợp đồng nào mới là bản cuối?',
      'Câu trả lời đang nằm rải rác trong bảng tính, trong hộp thư, và trong trí nhớ của từng người.',
      'Chỉ cần một mắt xích bị quên, cả công việc dừng lại.',
    ],
    big: ['Thứ Hai, 8:00', 'Còn tiền không?', 'Ai duyệt?', 'Bản nào là bản cuối?'],
  },
  {
    kind: 'reveal', label: 'Một nơi', title: 'Một nơi duy nhất',
    lines: [
      'Từ hôm nay, mọi câu trả lời nằm ở cùng một nơi.',
      'Đây là hệ thống mua sắm điện tử của Công ty Chứng khoán Thành phố Hồ Chí Minh.',
      'Ngân sách, đề nghị chi, nhà cung cấp, tờ trình và hợp đồng, liền một mạch.',
      'Hãy cùng theo một khoản mua, từ lúc bắt đầu cho đến khi nó được nhắc lại vào năm sau.',
    ],
    big: ['', '', '', ''],
    budget: [300, 300, 300, 300],
  },
  {
    kind: 'block', label: 'Chặn vượt chi', title: 'Dừng lại đúng lúc',
    lines: [
      'Phòng Công nghệ đề nghị chi bốn trăm năm mươi triệu đồng để thuê máy chủ.',
      'Dòng ngân sách của họ chỉ còn ba trăm triệu.',
      'Hệ thống chặn lại ngay, trước khi bất kỳ đồng nào được cam kết.',
      'Không đủ ngân sách thì không ai chi được. Không cần đến cuối quý mới phát hiện.',
    ],
    big: ['', '', '', ''],
    budget: [300, 300, 300, 300],
  },
  {
    kind: 'move', label: 'Điều chuyển', title: 'Gỡ nút thắt',
    lines: [
      'Bị chặn không có nghĩa là bế tắc.',
      'Phòng gửi đề nghị điều chuyển từ một dòng còn dư sang dòng đang thiếu.',
      'Đề nghị được người có thẩm quyền duyệt, và số dư thay đổi ngay trên hệ thống.',
      'Giờ thì khoản chi được giữ chỗ. Không ai khác có thể dùng trùng số tiền đó.',
    ],
    big: ['', '', '', ''],
    budget: [300, 300, 600, 150],
  },
  {
    kind: 'supplier', label: 'Nhà cung cấp', title: 'Chọn đúng đối tác',
    lines: [
      'Thuê của ai? Câu trả lời cũng không còn nằm trong trí nhớ của một người.',
      'Mỗi nhà cung cấp có hồ sơ được phê duyệt, cùng điểm đánh giá theo từng tiêu chí có trọng số.',
      'Danh sách sử dụng trong năm được Ban mua sắm biểu quyết thông qua.',
      'Đối tác được chọn vì đã được kiểm chứng, không phải vì quen tay.',
    ],
    big: ['', '', '', ''],
    budget: [150, 150, 150, 150],
  },
  {
    kind: 'sign', label: 'Phê duyệt', title: 'Đúng người, đúng thứ tự',
    lines: [
      'Tờ trình đi theo đúng luồng phê duyệt đã được cấu hình.',
      'Trưởng đơn vị xem xét. Tài chính rà soát.',
      'Người có thẩm quyền quyết định, và quyết định nào cũng phải xác nhận lại.',
      'Vắng mặt thì ủy quyền, để công việc không phải chờ.',
    ],
    big: ['', '', '', ''],
    budget: [150, 150, 150, 150],
  },
  {
    kind: 'contract', label: 'Hợp đồng', title: 'Từng con chữ đều còn dấu',
    lines: [
      'Đến lượt hợp đồng. Tài chính và Pháp chế cùng rà soát trên một hồ sơ.',
      'Tạm ứng năm mươi phần trăm được đề nghị giảm còn ba mươi.',
      'Điều khoản phạt chậm tiến độ được bổ sung.',
      'Các phiên bản được so sánh với nhau, nên không thay đổi nào lọt qua trong im lặng.',
    ],
    big: ['', '', '', ''],
    budget: [150, 150, 150, 150],
  },
  {
    kind: 'remind', label: 'Nhắc hạn', title: 'Một năm sau',
    lines: [
      'Ký xong, câu chuyện vẫn chưa kết thúc.',
      'Hợp đồng được theo dõi, cùng các đợt thanh toán sắp tới.',
      'Khi ngày hết hạn đến gần, hệ thống nhắc trước.',
      'Lần này, không còn ai phải giật mình vào sáng thứ Hai.',
    ],
    big: ['', '', '', ''],
  },
  {
    kind: 'finale', label: 'Tổng kết', title: 'Một hành trình trọn vẹn',
    lines: [
      'Một khoản mua, đi qua đúng cửa, đúng người, đúng ngân sách.',
      'Mỗi bước đều để lại dấu vết, và tra lại được khi cần.',
      'Đó là sự minh bạch mà hệ thống mang lại.',
      'Mời bạn đăng nhập.',
    ],
    big: ['Đúng ngân sách', 'Tra lại được', 'Minh bạch', 'HSC eProcurement'],
  },
];
