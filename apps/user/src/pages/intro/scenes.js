// Kịch bản phim giới thiệu: mỗi cảnh là một màn hình mô phỏng theo chức năng đã có, số liệu minh họa.
// lines: mỗi câu là một lần đọc và một dòng phụ đề. Thuộc tính at là thứ tự câu (từ 0) mà phần đó xuất hiện hoặc được trỏ vào.
const ok = (t) => ['ok', t];
const warn = (t) => ['warn', t];
const bad = (t) => ['bad', t];
const info = (t) => ['info', t];

export const SCENES = [
  {
    title: 'HSC eProcurement', cover: true,
    lines: [
      'Đây là eProcurement, hệ thống mua sắm của Công ty Chứng khoán Thành phố Hồ Chí Minh.',
      'Ngân sách, đề nghị chi, nhà cung cấp, tờ trình và hợp đồng nằm chung một nơi, dùng ngay trên trình duyệt.',
      'Trong vài phút tới, bạn sẽ đi qua từng màn hình làm việc chính của hệ thống.',
    ],
  },
  {
    title: 'Tổng quan ngân sách', tab: 'Tổng quan',
    kpis: [['Dự toán', '12.400'], ['Tạm giữ', '1.150'], ['Thực chi', '6.820'], ['Còn lại', '4.430']],
    table: {
      head: ['Phòng ban', 'Dự toán', 'Thực chi', 'Còn lại', 'Đã dùng'],
      rows: [
        ['Phòng Công nghệ', '5.200', '3.100', '1.500', { bar: 71 }],
        ['Phòng Vận hành', '3.100', '1.740', '1.060', { bar: 66 }],
        ['Phòng Tiếp thị', '2.400', '1.380', '720', { bar: 70 }],
        ['Phòng Nhân sự', '1.700', '600', '1.150', { bar: 32 }],
      ],
      mark: { 1: 0, 2: 3 },
    },
    lines: [
      'Màn hình tổng quan cho thấy toàn công ty đã lập bao nhiêu ngân sách, đang tạm giữ, đã chi và còn lại bao nhiêu.',
      'Số liệu tách theo từng Phòng ban, để thấy đơn vị nào đang chi nhanh.',
      'Cũng xem được theo mã chi phí, theo dự án, và các hồ sơ đang chờ chính bạn duyệt.',
    ],
  },
  {
    title: 'Lập và duyệt phiếu dự toán', tab: 'Ngân sách (QT-02)', button: '+ Lập phiếu mới', press: 1,
    table: {
      head: ['Phiếu', 'Năm', 'Phòng ban', 'Bước hiện tại', 'Tổng dự toán', 'Trạng thái'],
      rows: [
        ['#1024', '2027', 'Phòng Công nghệ', 'Duyệt cấp Khối', '5.200.000.000', warn('Chờ duyệt')],
        ['#1023', '2027', 'Phòng Vận hành', 'FAD tổng hợp', '3.100.000.000', info('Đang xử lý')],
        ['#1022', '2027', 'Phòng Tiếp thị', 'Lập chi tiết', '2.400.000.000', ['gray', 'Nháp']],
        ['#1019', '2026', 'Phòng Nhân sự', 'Ban hành và khóa', '1.700.000.000', ok('Hiệu lực')],
      ],
      mark: { 2: 0 },
    },
    lines: [
      'Mỗi Phòng ban lập phiếu dự toán cho năm tới ngay trên hệ thống.',
      'Bạn có thể lập phiếu mới, kế thừa số liệu đã có, hoặc nạp từ tệp Excel theo mẫu.',
      'Danh sách cho biết mỗi phiếu đang ở bước nào và tổng số tiền đề xuất.',
    ],
  },
  {
    title: 'Đối chiếu với thực chi', tab: 'Ngân sách (QT-02)', stage: 0,
    table: {
      head: ['Mã L8', 'Hạng mục', 'Thực chi', 'Đề xuất', 'Biến động', 'Bằng chứng'],
      rows: [
        ['6421', 'Phần mềm bản quyền', '1.200', '1.260', '+5%', ok('Không yêu cầu')],
        ['6422', 'Thuê máy chủ', '900', '1.170', '+30%', warn('Cần giải trình')],
        ['6425', 'Bảo trì thiết bị', '400', '380', '-5%', ok('Không yêu cầu')],
        ['6431', 'Dịch vụ dữ liệu', '0', '250', 'Mã mới', warn('Cần giải trình')],
      ],
      mark: { 1: 1, 2: 3 },
    },
    note: { at: 2, tone: 'warn', text: 'Còn dòng cần giải trình. Nhập lý do trước khi gửi duyệt.' },
    lines: [
      'Khi mở phiếu, số đề xuất được đặt ngay cạnh số thực chi để đối chiếu theo từng mã chi phí.',
      'Dòng tăng hoặc giảm vượt ngưỡng của kỳ ngân sách được đánh dấu cần giải trình.',
      'Mã chi phí mới chưa từng chi cũng phải có lý do, nếu thiếu thì phiếu chưa gửi đi được.',
    ],
  },
  {
    title: 'Phê duyệt đúng thẩm quyền', tab: 'Ngân sách (QT-02)', stage: 1, button: 'Xác nhận phê duyệt', press: 2,
    table: {
      head: ['Bước', 'Người phụ trách', 'Quyết định', 'Nhận xét'],
      rows: [
        ['Trưởng phòng nghiệp vụ', 'Người dùng 1', ok('Đã duyệt'), 'Đúng kế hoạch'],
        ['Giám đốc Khối', 'Người dùng 2', warn('Chờ duyệt'), '-'],
        ['FAD tổng hợp', 'Người dùng 3', ['gray', 'Chưa tới'], '-'],
        ['Phê duyệt cấp cao', 'CEO, HĐQT', ['gray', 'Chưa tới'], '-'],
      ],
      mark: { 0: 0, 1: 1 },
    },
    lines: [
      'Phiếu đi theo luồng phê duyệt đã cấu hình. Thanh tiến trình cho biết hồ sơ đang nằm ở đâu.',
      'Mỗi bước có người phụ trách rõ ràng. Người duyệt đồng ý, trả lại để bổ sung, hoặc từ chối.',
      'Bấm phê duyệt phải xác nhận lại, và quyết định được ghi vào lịch sử hồ sơ.',
    ],
  },
  {
    title: 'Tổng hợp và áp dụng', tab: 'Ngân sách (QT-02)', button: 'Áp dụng ngân sách', press: 2,
    table: {
      head: ['Khối', 'Số phiếu', 'Đã duyệt', 'Tổng dự toán', 'Tình trạng'],
      rows: [
        ['Khối Công nghệ', '3', '3', '6.900.000.000', ok('Đủ phiếu')],
        ['Khối Vận hành', '4', '4', '3.800.000.000', ok('Đủ phiếu')],
        ['Khối Kinh doanh', '3', '2', '1.700.000.000', warn('Còn thiếu')],
      ],
      mark: { 0: 0, 1: 2 },
    },
    lines: [
      'Tài chính cộng dự toán của mọi Phòng ban thành bức tranh toàn công ty.',
      'Đơn vị nào chưa nộp hoặc chưa duyệt xong hiện ra ngay, không phải đi hỏi từng nơi.',
      'Sau khi cấp có thẩm quyền thông qua, ngân sách được áp dụng chính thức kèm văn bản phê duyệt.',
    ],
  },
  {
    title: 'Đề nghị chi và giữ chỗ', tab: 'Chi tiêu', button: 'Lập yêu cầu và giữ chỗ', press: 1,
    form: [['Phòng ban', 'Phòng Công nghệ'], ['Mã chi phí (L8)', '6422 - Thuê máy chủ'], ['Giá trị (VND)', '450.000.000'], ['Còn lại của dòng', '300.000.000']],
    note: { at: 2, tone: 'bad', text: 'Số dư ngân sách khả dụng không đủ cho yêu cầu này. Vui lòng tạo đề nghị điều chuyển hoặc bổ sung ngân sách.' },
    lines: [
      'Khi cần mua, Phòng ban lập đề nghị chi trên đúng dòng ngân sách của mình.',
      'Gửi yêu cầu, hệ thống giữ chỗ số tiền đó, để không ai khác dùng trùng.',
      'Nếu số dư không đủ, yêu cầu bị chặn ngay và hệ thống hướng dẫn đề nghị điều chuyển hoặc bổ sung.',
    ],
  },
  {
    title: 'Số dư và lịch sử biến động', tab: 'Chi tiêu',
    table: {
      head: ['Thời điểm', 'Dòng', 'Loại', 'Số tiền (VND)', 'Hồ sơ', 'Người thực hiện'],
      rows: [
        ['02/01 09:12', '6422', info('Tạm giữ'), '250.000.000', 'YC-118', 'Người dùng 4'],
        ['02/01 10:05', '6421', ok('Điều chỉnh tăng'), '100.000.000', 'DC-031', 'Người dùng 3'],
        ['02/01 14:40', '6425', ['gray', 'Hoàn trả'], '40.000.000', 'YC-097', 'Người dùng 5'],
        ['02/01 16:20', '6421', warn('Thực chi'), '320.000.000', 'TT-210', 'Người dùng 3'],
      ],
      mark: { 0: 0, 1: 1, 2: 2 },
    },
    lines: [
      'Mọi lần tạm giữ, điều chỉnh, hoàn trả hay thực chi đều nằm trong sổ biến động.',
      'Cần thêm tiền hay chuyển giữa hai dòng, bạn gửi đề nghị điều chỉnh để được duyệt.',
      'Nhờ vậy, số còn lại của từng dòng luôn giải thích được từ đâu mà có.',
    ],
  },
  {
    title: 'Nhà cung cấp và đánh giá', tab: 'Nhà cung cấp', button: '+ Tạo hồ sơ NCC', press: 0,
    table: {
      head: ['Tên pháp lý', 'Nhóm', 'Loại', 'Điểm', 'Hạng', 'Trạng thái'],
      rows: [
        ['Nhà cung cấp A', 'Công nghệ', 'Dịch vụ', '92', 'A', ok('Đã duyệt')],
        ['Nhà cung cấp B', 'Văn phòng', 'Hàng hóa', '78', 'B', ok('Đã duyệt')],
        ['Nhà cung cấp C', 'Tiếp thị', 'Dịch vụ', '-', '-', warn('Chờ duyệt')],
        ['Nhà cung cấp D', 'Công nghệ', 'Dịch vụ', '61', 'C', ok('Đã duyệt')],
      ],
      mark: { 1: 2, 2: 0 },
    },
    lines: [
      'Mỗi nhà cung cấp có một hồ sơ, gồm thông tin pháp lý, nhóm hàng và tài liệu kèm theo.',
      'Hồ sơ mới phải được phê duyệt. Bổ sung còn thiếu thì người lập nhận lại để hoàn thiện.',
      'Mỗi đợt đánh giá, người được mời chấm điểm theo tiêu chí có trọng số, từ đó ra điểm và hạng.',
    ],
  },
  {
    title: 'Danh sách nhà cung cấp năm', tab: 'Nhà cung cấp', button: 'Gửi rà soát', press: 1,
    table: {
      head: ['Nhóm dịch vụ', 'Nhà cung cấp', 'Chi tiết dịch vụ', 'Đánh giá', 'Trạng thái'],
      rows: [
        ['Hạ tầng', 'Nhà cung cấp A', 'Thuê máy chủ', 'Hạng A', ok('Đã rà soát')],
        ['Văn phòng', 'Nhà cung cấp B', 'Văn phòng phẩm', 'Hạng B', ok('Đã rà soát')],
        ['Truyền thông', 'Nhà cung cấp C', 'Tổ chức sự kiện', 'Mới', warn('Trình bổ sung')],
      ],
      mark: { 0: 0, 2: 2 },
    },
    note: { at: 2, tone: 'info', text: 'Ban mua sắm biểu quyết: trên 50% thành viên đồng ý là thông qua.' },
    lines: [
      'Đầu kỳ, mỗi Phòng ban trình danh sách nhà cung cấp mình sẽ dùng trong năm.',
      'Danh sách qua các bước rà soát, rồi gộp thành một gói trình Ban mua sắm.',
      'Ban mua sắm biểu quyết. Trong năm cần thêm nhà cung cấp thì trình bổ sung kèm lý do.',
    ],
  },
  {
    title: 'Cổng rà soát hồ sơ', tab: 'Rà soát hồ sơ', button: 'Nhận & Mở', press: 2,
    table: {
      head: ['Hồ sơ', 'Loại', 'Người đề xuất', 'Hạn xử lý', 'Trạng thái'],
      rows: [
        ['TT-2027-014', 'Tờ trình', 'Người dùng 4', 'Còn 2 ngày', info('Đang rà soát')],
        ['HD-2027-008', 'Hợp đồng', 'Người dùng 5', 'Còn 4 giờ', warn('Chờ nhận')],
        ['PL-2027-003', 'Phụ lục', 'Người dùng 6', 'Quá hạn 1 ngày', bad('Quá hạn')],
      ],
      mark: { 1: 0, 2: 1 },
    },
    lines: [
      'Tờ trình, hợp đồng và phụ lục được gửi qua một cổng chung thay vì thư rải rác.',
      'Hàng chờ cho Tài chính và Pháp chế thấy hồ sơ nào sắp đến hạn, hồ sơ nào đã trễ.',
      'Người phụ trách nhận hồ sơ hoặc được phân công, và việc gì cũng có người đứng tên.',
    ],
  },
  {
    title: 'Rà soát và so sánh phiên bản', tab: 'Rà soát hồ sơ', button: 'Kết luận', press: 2,
    table: {
      head: ['Điều khoản', 'Bản nộp đầu', 'Bản đã sửa', 'Góp ý'],
      rows: [
        ['Thanh toán', 'Tạm ứng 50%', 'Tạm ứng 30%', info('Tài chính')],
        ['Phạt chậm', 'Không quy định', '0,05% mỗi ngày', info('Pháp chế')],
        ['Thời hạn', '12 tháng', '12 tháng', ok('Không đổi')],
      ],
      mark: { 0: 0, 1: 1 },
    },
    lines: [
      'Người rà soát ghi góp ý ngay trên hồ sơ, sửa tệp bằng Word và trao đổi với người gửi.',
      'Hệ thống so sánh các phiên bản, để thấy điều khoản nào đã thay đổi sau mỗi vòng.',
      'Khi đủ ý kiến, hồ sơ được kết luận: đạt, yêu cầu bổ sung, hoặc từ chối.',
    ],
  },
  {
    title: 'Theo dõi hợp đồng', tab: 'Rà soát hồ sơ', button: 'Nhập từ Excel', press: 0,
    kpis: [['Đang hiệu lực', '48'], ['Sắp hết hạn', '6'], ['Cần xử lý ngay', '2']],
    table: {
      head: ['Hợp đồng', 'Nhà cung cấp', 'Hết hiệu lực', 'Cảnh báo'],
      rows: [
        ['HD-2026-031', 'Nhà cung cấp A', '31/01/2027', bad('Còn 29 ngày')],
        ['HD-2026-017', 'Nhà cung cấp B', '15/03/2027', warn('Sắp đến hạn')],
        ['HD-2025-102', 'Nhà cung cấp D', 'Tự gia hạn', info('Rà soát năm')],
      ],
      mark: { 1: 0, 2: 2 },
    },
    lines: [
      'Ký xong không phải là hết việc. Hợp đồng tiếp tục được theo dõi trên hệ thống.',
      'Hệ thống cảnh báo hợp đồng sắp hết hiệu lực và dòng tiền phải trả trong sáu tháng tới.',
      'Hợp đồng tự gia hạn được đưa vào đợt rà soát hằng năm của Tài chính và Pháp chế.',
    ],
  },
  {
    title: 'Phân quyền và nhật ký truy vết', tab: 'Hệ thống',
    table: {
      head: ['Thời điểm', 'Người thực hiện', 'Thao tác', 'Đối tượng'],
      rows: [
        ['02/01 09:12', 'Người dùng 4', info('Tạm giữ'), 'Dòng ngân sách 6422'],
        ['02/01 10:05', 'Người dùng 2', ok('Phê duyệt'), 'Phiếu dự toán #1024'],
        ['02/01 11:30', 'Người dùng 1', ['gray', 'Ủy quyền'], 'Quyền duyệt 3 ngày'],
        ['02/01 15:00', 'Quản trị', warn('Đổi vai trò'), 'Người dùng 6'],
      ],
      mark: { 1: 2, 2: 1 },
    },
    lines: [
      'Ai được xem, được lập, được duyệt đều theo vai trò, và có hạn mức duyệt tương ứng.',
      'Khi vắng mặt, người duyệt ủy quyền cho người khác trong một khoảng thời gian.',
      'Nhật ký truy vết ghi lại ai đã làm gì, lúc nào, phục vụ kiểm soát nội bộ và kiểm toán.',
    ],
  },
  {
    title: 'Giá trị mang lại', cover: true, points: ['Minh bạch', 'Đúng thẩm quyền', 'Chặn vượt ngân sách', 'Tra lại được'],
    lines: [
      'Bạn biết ngân sách còn bao nhiêu trước khi chi, và biết hồ sơ đang nằm ở bước nào.',
      'Mỗi quyết định đúng thẩm quyền, có dấu vết và tra lại được khi cần.',
      'Mời bạn đăng nhập để bắt đầu làm việc.',
    ],
  },
];
