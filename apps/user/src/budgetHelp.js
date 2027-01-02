// Nội dung hướng dẫn thao tác của các màn ngân sách. Nhãn nút phải khớp với màn hình; bản Anh ở i18n/en.js.
export default {
 "/budget-cycles": {
  "title": "Kỳ ngân sách",
  "purpose": "Nơi FAD mở một năm ngân sách, đặt hạn, nạp số so sánh và giao phiếu cho Phòng ban. Làm từ việc 1 đến việc 5 trên thẻ của kỳ; việc có nhãn Việc cần làm là việc kế tiếp.",
  "roles": [
   {
    "key": "fad",
    "label": "FAD lập và phát hành",
    "perms": [
     "budget_cycle.manage"
    ],
    "steps": [
     [
      "Tạo kỳ ngân sách",
      "Bấm + Tạo kỳ ngân sách ở góc trên phải. Nhập Năm ngân sách (bắt buộc), Ngưỡng phải giải trình (%) và các ngày hạn, rồi bấm Tạo kỳ. Mỗi năm chỉ có một kỳ."
     ],
     [
      "Kiểm tra hạn và ngưỡng",
      "Ở việc 1, bấm Sửa hạn và ngưỡng nếu cần đổi. Forecast tăng quá ngưỡng so với ước năm trước, hoặc là mã mới, thì phải giải trình."
     ],
     [
      "Nạp thực chi năm trước",
      "Ở việc 2, bấm Nạp thực chi. Bấm Tải file mẫu, điền số theo đúng các cột, bấm Chọn tệp thực chi. Hệ thống kiểm tra trước: nếu báo lỗi thì sửa tệp và chọn lại; nếu đạt thì xem bảng theo mã và tháng rồi bấm Xác nhận nạp. Nạp lại cùng tháng của một Phòng ban sẽ thay số cũ."
     ],
     [
      "Đính mẫu và hướng dẫn cho Phòng ban",
      "Bấm Mẫu và hướng dẫn trên thẻ kỳ, ghi chú (nếu cần) rồi bấm Đính tài liệu. Người lập thấy các tệp này ngay trong phiếu của họ."
     ],
     [
      "Lập forecast (bắt buộc)",
      "Ở việc 3, bấm Lập forecast ở dòng Phòng ban, rồi bấm Tính forecast từ thực chi. Xem cảnh báo, chọn cách ước, tỷ lệ tăng giá, nhập số và giải trình nếu cần, bấm Lưu và tính lại. Phòng ban chưa nhìn thấy cho đến khi phát hành."
     ],
     [
      "Phát hành cho Phòng ban",
      "Ở việc 4, bấm Chọn Phòng ban để phát hành, tích Khối hoặc Phòng ban, bấm Trình phát hành (hoặc Phát hành nếu luồng không yêu cầu người duyệt). Chỉ chọn được Phòng ban đã đủ forecast. Khi trình, một người FAD khác phải duyệt."
     ],
     [
      "Theo dõi việc nộp",
      "Vào màn Tổng quan kỳ ngân sách để xem ai chưa lập, ai đã nộp, ai bị trả lại. Đến bước duyệt của FAD, mở phiếu và duyệt hoặc trả lại."
     ],
     [
      "Tổng hợp và khóa kỳ",
      "Bấm Xem tổng hợp để lập gói trình cấp cao và áp dụng. Bấm Khóa kỳ khi không chờ thêm Phòng ban nào (bắt buộc ghi lý do, không mở lại được). Kỳ cũng tự khóa khi mọi Phòng ban đã áp dụng."
     ]
    ]
   },
   {
    "key": "approver",
    "label": "FAD phê duyệt phát hành",
    "perms": [
     "budget_cycle.manage"
    ],
    "steps": [
     [
      "Mở yêu cầu",
      "Vào Kỳ ngân sách. Việc 4 ghi rõ ai đã trình và ai được duyệt. Bấm Xem số và duyệt."
     ],
     [
      "Xem số từng Phòng ban",
      "Trong cửa sổ, bấm Xem forecast ở từng Phòng ban. Bạn sửa, thêm, xóa dòng và góp ý được, rồi bấm Lưu và tính lại."
     ],
     [
      "Duyệt hoặc trả lại",
      "Bấm Duyệt phát hành: phiếu xuất hiện cho Phòng ban. Trả lại để người trình sửa, Từ chối để loại Phòng ban khỏi đợt này. Người đã trình không tự duyệt được, chỉ Rút lại."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Không thấy nút Trình phát hành",
    "Đang có một yêu cầu chờ duyệt. Người trình bấm Rút lại, hoặc người duyệt Trả lại rồi trình lại."
   ],
   [
    "Không có Phòng ban nào để chọn",
    "Chưa Phòng ban nào bật Lập ngân sách. Quản trị bật ở màn Khối, Phòng ban."
   ],
   [
    "Báo chưa có người thứ hai duyệt",
    "Quản trị cần gán thêm người vào vai trò phê duyệt phát hành của luồng ngân sách."
   ]
  ]
 },
 "/plans": {
  "title": "Lập và duyệt phiếu",
  "purpose": "Danh sách phiếu dự toán của bạn. Màn Tổng quan kỳ ngân sách cho biết hạn và việc đang Chờ bạn.",
  "roles": [
   {
    "key": "leader",
    "label": "GĐNV / TPNV",
    "perms": [
     "budget_plan.assign"
    ],
    "steps": [
     [
      "Xem việc đang chờ",
      "Nhìn khung vàng Chờ bạn ở đầu màn và bấm vào mã phiếu. Hạn đỏ là đã quá hạn."
     ],
     [
      "Mở phiếu của Phòng ban",
      "Bấm Sửa ở dòng phiếu của năm đang làm. Nếu FAD đã phát hành thì phiếu có sẵn, không cần lập mới."
     ],
     [
      "Giao việc, lập số, gửi duyệt",
      "Làm trong màn chi tiết phiếu. Mở phiếu sẽ thấy hướng dẫn riêng và khung Việc của bạn lúc này."
     ]
    ]
   },
   {
    "key": "staff",
    "label": "Chuyên viên được giao",
    "perms": [
     "budget_plan.edit"
    ],
    "steps": [
     [
      "Tìm phần được giao",
      "Trong Tổng quan kỳ ngân sách, chọn Việc được giao: xem phiếu, phần được giao, hạn và tiến độ. Bấm vào mã phiếu."
     ],
     [
      "Nhập số rồi nộp",
      "Trong phiếu: nhập các dòng thuộc phần của bạn, bấm Lưu thay đổi, sau đó bấm Nộp phần của tôi."
     ]
    ]
   },
   {
    "key": "creator",
    "label": "Tự lập phiếu mới",
    "perms": [
     "budget_plan.edit"
    ],
    "steps": [
     [
      "Tạo phiếu",
      "Bấm + Lập phiếu mới, chọn Năm và Phòng ban, bấm + Thêm dòng cho từng khoản, bấm Lưu nháp. Nạp cả tệp Excel thì dùng Nạp từ file."
     ],
     [
      "Kế thừa năm trước",
      "Ở phiếu đang Hiệu lực, bấm Kế thừa và nhập năm mới. Hệ thống tạo bản nháp mới từ số cũ."
     ],
     [
      "Xóa phiếu nhập sai",
      "Chỉ xóa được phiếu Nháp hoặc Trả lại chưa có tệp đính kèm và lịch sử phiên bản. Còn lại nhờ ADMIN hủy hồ sơ."
     ]
    ]
   },
   {
    "key": "reviewer",
    "label": "Người duyệt (FAD, GĐĐH Khối)",
    "perms": [
     "budget_plan.approve"
    ],
    "steps": [
     [
      "Mở phiếu chờ duyệt",
      "Lọc Trạng thái là Chờ duyệt, hoặc bấm mã phiếu trong khung Chờ bạn, rồi bấm Xem."
     ],
     [
      "Duyệt hoặc trả lại",
      "Đọc số và minh chứng ở màn chi tiết, rồi ở cột Phê duyệt bấm Xác nhận phê duyệt hoặc Trả lại / Yêu cầu bổ sung (phải ghi nhận xét)."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Không thấy phiếu của Phòng ban",
    "Có thể FAD chưa phát hành, hoặc phiếu còn là bản nháp FAD. Liên hệ FAD."
   ],
   [
    "Báo phiếu vừa được người khác sửa",
    "Tải lại trang rồi nhập lại phần thay đổi của bạn."
   ]
  ]
 },
 "/plans/:id": {
  "title": "Chi tiết phiếu dự toán",
  "purpose": "Nơi lập số, giao việc, đính minh chứng, gửi duyệt và duyệt một phiếu. Bên trái là tiến trình duyệt: ai đã xử lý, đang chờ ai.",
  "roles": [
   {
    "key": "staff",
    "label": "Chuyên viên được giao",
    "perms": [
     "budget_plan.edit"
    ],
    "steps": [
     [
      "Xem phần của bạn",
      "Bảng Phân công lập ngân sách ghi phần được giao (Main Item hoặc mã chi phí) và hạn. Màn chỉ hiện và cho sửa các dòng thuộc phần đó."
     ],
     [
      "Nhập từng dòng",
      "Bấm + Thêm dòng. Chọn Mã chi phí (L8), Cost Center, Dự án (nếu có), BAU hoặc NEW, Loại tiền, Số tiền. Cột Quy đổi VND tự tính. Dòng nhập theo 12 tháng thì mở Số tiền 12 tháng để sửa."
     ],
     [
      "Dùng bảng Danh mục hoặc tệp",
      "Bảng lập ngân sách theo Danh mục có số năm trước; bấm Thêm để đưa mã vào phiếu. Hoặc bấm Tải file mẫu, điền rồi bấm Nạp file."
     ],
     [
      "Viết diễn giải",
      "Ở dòng Diễn giải dưới mỗi khoản, ghi lý do khi số lệch nhiều so với thực chi hoặc là mã mới. Màn hiện sẵn thực chi năm trước và phần trăm chênh lệch."
     ],
     [
      "Đính minh chứng",
      "Ở khung Minh chứng và mẫu của kỳ, chọn Cả phiếu hoặc một mã, bấm Đính minh chứng (Word, Excel, PDF, thư)."
     ],
     [
      "Lưu rồi nộp",
      "Bấm Lưu thay đổi trước, sau đó bấm Nộp phần của tôi. Đã nộp thì không sửa được nữa, trừ khi GĐNV/TPNV bấm Trả lại."
     ]
    ]
   },
   {
    "key": "leader",
    "label": "GĐNV / TPNV",
    "perms": [
     "budget_plan.assign"
    ],
    "steps": [
     [
      "Đọc mẫu và số FAD điền sẵn",
      "Tải các tệp Mẫu phát hành ở khung Minh chứng và mẫu của kỳ. Xem bảng số đang có trong phiếu."
     ],
     [
      "Giao việc cho cấp dưới (nếu cần)",
      "Ở Phân công lập ngân sách: chọn Người lập, Giao theo (Main Item hoặc Mã chi phí), Phần được giao, Hạn, bấm Giao việc. Tự làm hết thì bỏ qua bước này."
     ],
     [
      "Theo dõi và trả lại phần chưa đạt",
      "Cột Tiến độ ghi Đã nộp hoặc Đang lập. Phần chưa đạt bấm Trả lại và ghi lý do; muốn đổi người thì bấm Thu hồi rồi giao lại."
     ],
     [
      "Rà soát toàn phiếu",
      "Kiểm tra tổng tiền, từng dòng, diễn giải, minh chứng. Sửa trực tiếp rồi bấm Lưu thay đổi. Nhập Excel sẽ thay toàn bộ dòng."
     ],
     [
      "Gửi duyệt",
      "Lưu xong bấm Gửi duyệt. Cửa sổ hiện danh sách người sẽ duyệt và phần chưa nộp; đọc rồi bấm Gửi duyệt lần nữa."
     ],
     [
      "Khi bị trả lại",
      "Mở Lịch sử ở khung tiến trình để đọc nhận xét, sửa, lưu và Gửi duyệt lại."
     ]
    ]
   },
   {
    "key": "reviewer",
    "label": "Người duyệt (FAD, GĐĐH Khối)",
    "perms": [
     "budget_plan.approve"
    ],
    "steps": [
     [
      "Xem phiếu",
      "Xem tổng tiền, bảng phân bổ (bấm Xem đủ cột để thấy 12 tháng), diễn giải, minh chứng và So sánh phiên bản."
     ],
     [
      "Chỉnh số (FAD)",
      "Nếu bước cho phép, bấm Điều chỉnh số (FAD), sửa, bấm Lưu điều chỉnh và ghi lý do. Số cũ vẫn lưu ở lịch sử phiên bản."
     ],
     [
      "Đồng ý",
      "Ở cột Phê duyệt bấm Xác nhận phê duyệt (hoặc Đạt). Phiếu chuyển sang người ở bước kế tiếp."
     ],
     [
      "Không đồng ý",
      "Ghi Nhận xét, chọn Khi trả lại chuyển về ai (nếu được chọn), bấm Trả lại / Yêu cầu bổ sung. Từ chối (nếu có) kết thúc phiếu, không sửa lại được."
     ]
    ]
   },
   {
    "key": "fad",
    "label": "FAD sau khi duyệt",
    "perms": [
     "budget_plan.apply"
    ],
    "steps": [
     [
      "Phiếu đã duyệt",
      "Phiếu chờ gói trình cấp cao ở màn Tổng hợp ngân sách."
     ],
     [
      "Cần sửa lại",
      "Bấm Mở điều chỉnh, ghi lý do. Phiếu quay lại để sửa và duyệt lại."
     ],
     [
      "Xuất số liệu",
      "Bấm Xuất Excel ở đầu màn, hoặc Tải file tổng hợp (Excel) ở bảng Danh mục."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Không sửa được phiếu",
    "Phiếu chỉ sửa được khi Nháp hoặc Trả lại. Kỳ đã khóa thì chỉ Quản trị mua sắm hoặc FAD sửa, kèm lý do."
   ],
   [
    "Nút Lưu bị mờ",
    "Cần ít nhất một dòng và mỗi dòng có số tiền lớn hơn 0."
   ],
   [
    "Báo dòng bị trùng",
    "Hai dòng cùng mã chi phí, Cost Center, dự án và BAU/NEW. Gộp thành một dòng."
   ],
   [
    "Không gửi duyệt được",
    "Bấm vào nút bị mờ để xem lý do: thiếu người duyệt, bạn không đúng vai trò gửi, hoặc phiếu còn là bản nháp FAD."
   ]
  ]
 },
 "/consolidation": {
  "title": "Tổng hợp ngân sách",
  "purpose": "Cộng số mọi Phòng ban của một năm, lập gói trình CEO, HĐQT, ĐHĐCĐ, rồi áp dụng chính thức vào Budget Control.",
  "roles": [
   {
    "key": "fad",
    "label": "FAD tổng hợp",
    "perms": [
     "budget_package.manage",
     "budget_plan.apply"
    ],
    "steps": [
     [
      "Chọn năm và xem ai còn thiếu",
      "Chọn Năm ở góc trên. Xem 4 ô số và cột Trạng thái của từng Phòng ban; bấm mã phiếu để mở."
     ],
     [
      "Lập gói trình",
      "Khi đã có phiếu duyệt cấp Khối, bấm Lập gói trình. Nếu còn Phòng ban chưa sẵn sàng thì phải ghi lý do trình khi chưa đủ."
     ],
     [
      "Đính tài liệu trình",
      "Trong gói đang chờ, bấm Đính tài liệu trình."
     ],
     [
      "Ghi nhận quyết định",
      "Sau mỗi cấp ký ngoài hệ thống, bấm Ghi nhận quyết định CEO (rồi HĐQT, ĐHĐCĐ). Nhập Kết quả, Số văn bản, Ngày văn bản, đính tệp bằng chứng, bấm Ghi nhận. Không sửa lại được."
     ],
     [
      "Khi bị từ chối",
      "Chọn Trả về: FAD chỉnh lại, hoặc Phòng ban làm lại (chọn Phòng ban). Sửa xong lập gói mới; dùng So sánh phiên bản để xem số đã đổi."
     ],
     [
      "Áp dụng chính thức",
      "Sau khi ĐHĐCĐ duyệt, bấm Áp dụng chính thức. Số vào Budget Control, sau đó chỉ đổi được bằng đề nghị điều chỉnh."
     ]
    ]
   },
   {
    "key": "senior",
    "label": "CEO, HĐQT, ĐHĐCĐ hoặc người ghi nhận",
    "perms": [
     "budget_package.decide"
    ],
    "steps": [
     [
      "Xem gói đang chờ",
      "Ở khung Gói trình, xem tổng tiền, Phòng ban trong gói và tệp đính kèm."
     ],
     [
      "Ghi quyết định đúng cấp",
      "Bấm Ghi nhận quyết định, chọn Phê duyệt hoặc Từ chối, nhập số và ngày văn bản, đính bằng chứng."
     ]
    ]
   },
   {
    "key": "viewer",
    "label": "Người theo dõi",
    "perms": [],
    "steps": [
     [
      "Xem số",
      "Chọn Năm, xem tổng theo Khối và theo mã chi phí. Xuất bảng bằng nút xuất tệp trên bảng."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Nút Áp dụng chính thức bị mờ",
    "Chưa có gói trình được ĐHĐCĐ duyệt, hoặc không có phiếu nào chờ áp dụng."
   ],
   [
    "Không lập được gói trình",
    "Đang có gói chờ quyết định, hoặc chưa phiếu nào duyệt cấp Khối."
   ]
  ]
 },
 "/import": {
  "title": "Nạp ngân sách từ file",
  "purpose": "Tạo phiếu hàng loạt từ tệp Excel theo mẫu. Mỗi dòng trong tệp là một tháng, hệ thống gộp thành dòng cả năm.",
  "roles": [
   {
    "key": "fad",
    "label": "Người nạp",
    "perms": [
     "budget_plan.import"
    ],
    "steps": [
     [
      "Tải file mẫu",
      "Bấm Tải file mẫu, thay số liệu mẫu bằng số thật, giữ nguyên tiêu đề cột."
     ],
     [
      "Đưa tệp vào",
      "Chọn tệp, kéo thả vào khung, hoặc dán vùng copy từ Excel kèm dòng tiêu đề."
     ],
     [
      "Sửa trên bảng chờ nạp",
      "Lỗi trong tệp phải sửa ở tệp rồi chọn lại. Ô dữ liệu có thể sửa ngay trên bảng, bấm ✕ để bỏ dòng."
     ],
     [
      "Kiểm tra",
      "Bấm Kiểm tra. Xử lý hết mục Lỗi cần sửa."
     ],
     [
      "Xác nhận nạp",
      "Bấm Xác nhận nạp. Phiếu nháp được tạo, mở từng phiếu để rà soát và gửi duyệt."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Báo mã chi phí chưa có",
    "FAD thêm mã trong Danh mục rồi nạp lại."
   ]
  ]
 },
 "/adjustments": {
  "title": "Điều chỉnh, bổ sung",
  "purpose": "Đổi ngân sách đã có hiệu lực: Bổ sung (thêm tiền), Điều chuyển (chuyển giữa hai dòng cùng Phòng ban, cùng năm), Điều chỉnh giảm.",
  "roles": [
   {
    "key": "maker",
    "label": "Người đề nghị",
    "perms": [
     "budget_adjustment.create"
    ],
    "steps": [
     [
      "Mở đề nghị",
      "Bấm + Tạo đề nghị và chọn Loại."
     ],
     [
      "Chọn dòng và số tiền",
      "Bổ sung chọn Đích. Điều chỉnh giảm chọn Nguồn. Điều chuyển chọn cả Nguồn và Đích. Số trong ngoặc là số còn lại của dòng."
     ],
     [
      "Ghi lý do và gửi",
      "Ghi Lý do, xem lưu đồ người duyệt hiện bên dưới, bấm Gửi đề nghị."
     ],
     [
      "Theo dõi",
      "Cột Trạng thái ghi bước đang chờ. Bấm Lưu đồ để xem ai đang giữ."
     ]
    ]
   },
   {
    "key": "approver",
    "label": "Người duyệt",
    "perms": [
     "budget_adjustment.approve"
    ],
    "steps": [
     [
      "Xem và quyết định",
      "Ở dòng có nút Duyệt, kiểm tra Nguồn, Đích, số tiền, lý do rồi bấm Duyệt hoặc Từ chối (phải ghi lý do)."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Không có dòng để chọn",
    "Phòng ban của bạn chưa có ngân sách đang hiệu lực. Chờ FAD áp dụng chính thức."
   ],
   [
    "Báo không đủ ngân sách",
    "Số chuyển hoặc giảm lớn hơn số còn lại của dòng nguồn."
   ]
  ]
 },
 "/control": {
  "title": "Theo dõi chi tiêu",
  "purpose": "Xem mỗi dòng ngân sách đang hiệu lực còn bao nhiêu. Màn này chỉ để xem.",
  "roles": [
   {
    "key": "all",
    "label": "Mọi người dùng",
    "perms": [],
    "steps": [
     [
      "Lọc số cần xem",
      "Chọn Năm, Phòng ban và các bộ lọc phía trên bảng, hoặc gõ vào ô tìm kiếm."
     ],
     [
      "Đọc các cột",
      "Hiện hành = Gốc cộng Bổ sung, Điều chuyển, Điều chỉnh. Còn lại = Hiện hành trừ Tạm giữ và Thực chi. Số đỏ là đã âm."
     ],
     [
      "Xuất tệp",
      "Dùng nút xuất trên bảng, bấm Cấu hình cột để chọn cột cần xuất."
     ]
    ]
   }
  ],
  "faq": [
   [
    "Bảng trống",
    "Ngân sách năm đó chưa được áp dụng chính thức, hoặc ngoài phạm vi Phòng ban bạn được xem."
   ]
  ]
 },
 "/ledger": {
  "title": "Sổ biến động",
  "purpose": "Nhật ký mọi lần tạm giữ, hoàn trả, thực chi, điều chỉnh của từng dòng ngân sách.",
  "roles": [
   {
    "key": "all",
    "label": "Người tra cứu",
    "perms": [],
    "steps": [
     [
      "Tìm biến động",
      "Gõ mã dòng, mã chi phí hoặc mã hồ sơ vào ô tìm kiếm."
     ],
     [
      "Đọc một dòng",
      "Cột Loại và Số tiền cho biết số đã đổi thế nào; cột Hồ sơ và Người thực hiện cho biết từ đâu."
     ]
    ]
   }
  ],
  "faq": []
 }
};
