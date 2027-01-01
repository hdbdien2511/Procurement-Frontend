import logo from '../../assets/hsc-logo.png';
import { Icon } from '../../icons';

// Ảnh chụp thật (nếu có) thay cho khung dựng, khớp theo tên tệp.
const SHOTS = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/intro/*.{png,jpg,webp}', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]),
);

const PILLARS = [['wallet', 'Ngân sách'], ['money', 'Cam kết chi'], ['building', 'Nhà cung cấp'], ['file', 'Hợp đồng']];
// Thứ tự hiện lần lượt của từng phần tử trong khung.
const d = (i) => ({ '--i': i });
const Tag = ({ tone, children }) => <span className={`tg ${tone}`}>{children}</span>;

const Rows = ({ items }) => (
  <div className="rows">
    {items.map(([main, sub, right, tone], i) => (
      <div className="row rise" style={d(i)} key={main}>
        <p><b>{main}</b><small>{sub}</small></p>
        <Tag tone={tone}>{right}</Tag>
      </div>
    ))}
  </div>
);

const Tiles = ({ items }) => (
  <div className="grid">
    {items.map(([icon, name, sub], i) => (
      <p className="rise" style={d(i)} key={name}><Icon name={icon} size={30} /><b>{name}</b><small>{sub}</small></p>
    ))}
  </div>
);

const Chain = ({ items }) => (
  <ol className="chain">
    {items.map(([who, state, tone], i) => (
      <li className={`rise ${tone}`} style={d(i * 1.4)} key={who}>
        <i>{tone === 'ok' ? <Icon name="check" size={28} /> : i + 1}</i>
        <b>{who}</b>
        <Tag tone={tone}>{state}</Tag>
      </li>
    ))}
  </ol>
);

const FRAMES = {
  cycle: ['Mở kỳ, giao việc rõ ràng', () => (
    <Rows items={[
      ['Phòng Công nghệ', '12 mã chi phí được giao · hạn 15/10', 'Đã nộp', 'ok'],
      ['Phòng Vận hành', '9 mã chi phí được giao · hạn 15/10', 'Đang lập', 'info'],
      ['Phòng Tiếp thị', '7 mã chi phí được giao · hạn 15/10', 'Đang lập', 'info'],
      ['Phòng Nhân sự', '6 mã chi phí được giao · hạn 15/10', 'Chưa nhận', 'gray'],
    ]} />
  )],
  attach: ['Hồ sơ đi cùng con số', () => (
    <Rows items={[
      ['Báo giá mở rộng lưu trữ.pdf', 'Dòng 6422 · Người dùng 4 tải lên', 'Báo giá', 'info'],
      ['Kế hoạch công nghệ 2027.docx', 'Dòng 6422 · Người dùng 4 tải lên', 'Giải trình', 'gray'],
      ['Bảng tính dung lượng.xlsx', 'Dòng 6431 · Người dùng 4 tải lên', 'Số liệu', 'gray'],
    ]} />
  )],
  packages: ['Hợp nhất và trình cấp cao nhất', () => (
    <div className="block">
      <div className="pair">
        <p className="rise"><small>Tổng dự toán toàn công ty (triệu đồng)</small><strong>128.450</strong></p>
        <p className="rise" style={d(1)}><small>Số đơn vị đã hợp nhất</small><strong className="ok">14/14</strong></p>
      </div>
      <Chain items={[['Tổng Giám đốc', 'Đã duyệt', 'ok'], ['Hội đồng Quản trị', 'Chờ duyệt', 'warn'], ['Đại hội đồng Cổ đông', 'Chưa tới', 'gray']]} />
    </div>
  )],
  publish: ['Phát hành đến từng đơn vị', () => (
    <div className="move">
      <p className="rise"><Icon name="file" size={36} /><b>Văn bản phê duyệt</b><small>Đính kèm thông báo</small></p>
      <span className="rise" style={d(2)}><Icon name="mail" size={44} /><Tag tone="ok">Đã gửi</Tag></span>
      <p className="rise" style={d(4)}><Icon name="users" size={36} /><b>14 đơn vị</b><small>Nhận ngân sách chính thức</small></p>
    </div>
  )],
  versioning: ['Bản cũ không bị ghi đè', () => (
    <Rows items={[
      ['Phiên bản 3 · đang áp dụng', 'Điều chỉnh quý 2 · 128.450 triệu', 'Hiện hành', 'ok'],
      ['Phiên bản 2', 'Điều chỉnh quý 1 · 126.900 triệu', 'Lưu', 'gray'],
      ['Phiên bản 1', 'Phê duyệt đầu năm · 124.000 triệu', 'Lưu', 'gray'],
    ]} />
  )],
  dashboard: ['Nhìn một lần thấy cả bức tranh', () => (
    <div className="bars dash">
      <div className="legend"><span className="s1">Thực chi</span><span className="s2">Giữ chỗ</span><span className="s3">Còn lại</span></div>
      {[['Công nghệ', 48, 27], ['Vận hành', 62, 14], ['Tiếp thị', 35, 22], ['Nhân sự', 55, 9]].map(([name, a, b], i) => (
        <div className="bar-row" key={name}>
          <b>{name}</b>
          <div className="track"><i className="spent grow" style={{ width: `${a}%`, ...d(i) }} /><i className="held grow" style={{ width: `${b}%`, ...d(i + 2) }} /></div>
        </div>
      ))}
    </div>
  )],
  profile: ['Hồ sơ đủ, mới được dùng', () => (
    <Chain items={[['Lập hồ sơ hoặc nhập Excel', 'Xong', 'ok'], ['Bổ sung chứng từ', 'Xong', 'ok'], ['Rà soát', 'Xong', 'ok'], ['Phê duyệt sử dụng', 'Chờ duyệt', 'warn']]} />
  )],
  criteria: ['Chấm điểm theo thước đo định trước', () => (
    <Rows items={[
      ['Giá cả', 'Nhóm Công nghệ · năm 2027', '29%', 'info'],
      ['Chất lượng dịch vụ', 'Nhóm Công nghệ · năm 2027', '29%', 'info'],
      ['Tiến độ thực hiện', 'Nhóm Công nghệ · năm 2027', '20%', 'info'],
      ['Đánh giá của Tài chính', 'Áp dụng cho mọi nhóm', '10%', 'ok'],
    ]} />
  )],
  review: ['Quy tắc nhắc điểm cần lưu ý', () => (
    <Rows items={[
      ['Tỷ lệ tạm ứng 50% giá trị hợp đồng', 'Điều 4 · Thanh toán', 'Nên giảm', 'warn'],
      ['Chưa quy định phạt chậm tiến độ', 'Điều 7 · Trách nhiệm', 'Bổ sung', 'warn'],
      ['Thời hạn thanh toán 30 ngày', 'Điều 4 · Thanh toán', 'Phù hợp', 'ok'],
      ['Hợp đồng tự động gia hạn', 'Điều 9 · Hiệu lực', 'Lưu ý', 'info'],
    ]} />
  )],
  discuss: ['Sửa và trao đổi tại một chỗ', () => (
    <div className="chat">
      {[['Tài chính', 'Đề nghị giảm tạm ứng còn 30% và thanh toán theo nghiệm thu.'], ['Pháp chế', 'Đã bổ sung điều khoản phạt chậm tiến độ trên bản Word.'], ['Người đề xuất', 'Nhà cung cấp đồng ý mức tạm ứng 30%.']].map(([who, text], i) => (
        <p className="rise" style={d(i * 3)} key={who}><b>{who}</b><span>{text}</span></p>
      ))}
    </div>
  )],
  signoff: ['Trình duyệt không cần chuyền tay', () => (
    <Chain items={[['Rà soát đạt', 'Xong', 'ok'], ['Tài chính xác nhận', 'Đã duyệt', 'ok'], ['Người có thẩm quyền', 'Chờ duyệt', 'warn'], ['Hoàn tất', 'Chưa tới', 'gray']]} />
  )],
  remind: ['Nhắc trước, không đợi quá hạn', () => (
    <Rows items={[
      ['HD-2026-031 · Nhà cung cấp A', 'Hết hiệu lực ngày 31/01/2027', 'Còn 29 ngày', 'warn'],
      ['HD-2025-102 · Nhà cung cấp D', 'Tự gia hạn ngày 10/03/2027', 'Rà soát trước', 'info'],
      ['HD-2026-017 · Nhà cung cấp B', 'Thanh toán đợt 3 ngày 15/03/2027', 'Sắp đến hạn', 'info'],
    ]} />
  )],
  correction: ['Sửa số liệu cũng cần người duyệt', () => (
    <div className="move">
      <p className="rise"><small>Giá trị đang ghi</small><strong>1.250</strong><small>Triệu đồng</small></p>
      <span className="rise" style={d(2)}><Icon name="pencil" size={44} /><Tag tone="warn">Chờ phê duyệt</Tag></span>
      <p className="rise" style={d(4)}><small>Giá trị đề nghị sửa</small><strong className="ok">1.520</strong><small>Kèm lý do</small></p>
    </div>
  )],
  flows: ['Luồng duyệt theo đúng quy định đơn vị', () => (
    <Tiles items={[['wallet', 'Dự toán', 'Đơn vị, Khối, Tài chính'], ['money', 'Điều chuyển', 'Theo hạn mức thẩm quyền'], ['building', 'Nhà cung cấp', 'Mua sắm, Tài chính'], ['file', 'Tờ trình', 'Rà soát rồi phê duyệt'], ['lock', 'Hợp đồng', 'Tài chính, Pháp chế'], ['flow', 'Theo phòng ban', 'Mỗi đơn vị một mẫu luồng']]} />
  )],
  compare: ['Dự toán đặt cạnh thực chi', () => (
    <div className="bars">
      <div className="legend"><span className="old">Thực chi 2026</span><span className="new">Đề xuất 2027</span><small>Triệu đồng</small></div>
      {[['Phần mềm bản quyền', 1200, 1260], ['Thuê máy chủ', 900, 1170], ['Bảo trì thiết bị', 400, 380]].map(([name, a, b], i) => (
        <div className="bar-row" key={name}>
          <b>{name}</b>
          <div>
            <p><i className="old grow" style={{ width: `${a / 14}%`, ...d(i) }} /><span>{a.toLocaleString('vi-VN')}</span></p>
            <p><i className="new grow" style={{ width: `${b / 14}%`, ...d(i + 1) }} /><span>{b.toLocaleString('vi-VN')}</span></p>
          </div>
        </div>
      ))}
    </div>
  )],
  variance: ['Vượt ngưỡng thì phải giải trình', () => (
    <div className="split">
      <div className="big rise"><small>6422 · Thuê máy chủ</small><strong className="warn">+30,0%</strong><span>900 lên 1.170 triệu đồng</span></div>
      <div className="note rise" style={d(3)}>
        <p><small>Thuyết minh biến động</small><Tag tone="warn">Bắt buộc</Tag></p>
        <blockquote>Mở rộng dung lượng lưu trữ cho hệ thống giao dịch theo kế hoạch công nghệ năm 2027.</blockquote>
      </div>
    </div>
  )],
  approval: ['Phê duyệt đúng cấp thẩm quyền', () => (
    <ol className="chain">
      {[['Trưởng đơn vị', 'Đã duyệt', 'ok'], ['Giám đốc Khối', 'Đã duyệt', 'ok'], ['Tài chính tổng hợp', 'Đã duyệt', 'ok'], ['CEO, HĐQT', 'Chờ duyệt', 'warn'], ['Áp dụng chính thức', 'Kèm văn bản', 'gray']].map(([who, state, tone], i) => (
        <li className={`rise ${tone}`} style={d(i * 1.6)} key={who}>
          <i>{tone === 'ok' ? <Icon name="check" size={28} /> : i + 1}</i>
          <b>{who}</b>
          <Tag tone={tone}>{state}</Tag>
        </li>
      ))}
    </ol>
  )],
  reserve: ['Giữ chỗ ngay khi đề nghị chi', () => (
    <div className="meter">
      <p><small>Dòng 6422 · Thuê máy chủ</small><strong>1.170</strong><span>triệu đồng được duyệt</span></p>
      <div className="track">
        <i className="spent grow" style={{ width: '48%' }} />
        <i className="held grow" style={{ width: '26%', ...d(5) }} />
      </div>
      <ul>
        <li className="spent rise"><b>560</b><span>Thực chi</span></li>
        <li className="held rise" style={d(5)}><b>310</b><span>Giữ chỗ mới</span></li>
        <li className="rise" style={d(7)}><b>300</b><span>Còn khả dụng</span></li>
      </ul>
    </div>
  )],
  request: ['Vượt số dư thì không ghi nhận', () => (
    <div className="block">
      <div className="pair">
        <p className="rise"><small>Giá trị đề nghị</small><strong className="bad">450.000.000</strong></p>
        <p className="rise" style={d(1)}><small>Số dư khả dụng</small><strong>300.000.000</strong></p>
      </div>
      <p className="alertbox rise" style={d(3)}><Icon name="lock" size={30} /><span>Số dư ngân sách khả dụng không đủ cho yêu cầu này. Vui lòng tạo đề nghị điều chuyển hoặc bổ sung ngân sách.</span></p>
    </div>
  )],
  transfer: ['Điều chuyển có phê duyệt', () => (
    <div className="move">
      <p className="rise"><small>Từ dòng</small><b>6425 · Bảo trì thiết bị</b><strong>-150</strong></p>
      <span className="rise" style={d(2)}><Icon name="swap" size={44} /><Tag tone="ok">Đã duyệt</Tag></span>
      <p className="rise" style={d(4)}><small>Sang dòng</small><b>6422 · Thuê máy chủ</b><strong className="ok">+150</strong></p>
    </div>
  )],
  ledger: ['Từng biến động đều còn dấu vết', () => (
    <Rows items={[
      ['Tạm giữ 250 triệu', 'Dòng 6422 · YC-118 · 02/01 09:12', 'Tạm giữ', 'info'],
      ['Điều chỉnh tăng 150 triệu', 'Dòng 6422 · DC-031 · 02/01 10:05', 'Điều chỉnh', 'ok'],
      ['Hoàn trả 40 triệu', 'Dòng 6425 · YC-097 · 02/01 14:40', 'Hoàn trả', 'gray'],
      ['Thực chi 320 triệu', 'Dòng 6421 · TT-210 · 02/01 16:20', 'Thực chi', 'warn'],
    ]} />
  )],
  suppliers: ['Đánh giá nhà cung cấp bằng điểm số', () => (
    <div className="split">
      <div className="big rise"><small>Nhà cung cấp A</small><strong>92</strong><span>Hạng A · Đã duyệt</span></div>
      <div className="weights">
        {[['Giá cả', 29, 90], ['Chất lượng dịch vụ', 29, 96], ['Tiến độ', 20, 88], ['Đánh giá của Tài chính', 10, 85]].map(([name, w, score], i) => (
          <p key={name}>
            <span>{name}<small>Trọng số {w}%</small></span>
            <i><i className="grow" style={{ width: `${score}%`, ...d(i + 1) }} /></i>
          </p>
        ))}
      </div>
    </div>
  )],
  annual: ['Ban mua sắm biểu quyết danh sách năm', () => (
    <div className="vote">
      <div className="people">
        {['Đồng ý', 'Đồng ý', 'Đồng ý', 'Đồng ý', 'Ý kiến khác'].map((v, i) => (
          <p className={`rise ${i < 4 ? 'yes' : ''}`} style={d(i * 1.2)} key={i}><i><Icon name={i < 4 ? 'check' : 'pencil'} size={30} /></i><b>Thành viên {i + 1}</b><small>{v}</small></p>
        ))}
      </div>
      <p className="result rise" style={d(7)}><strong>4/5</strong><span>Trên 50% đồng ý, danh sách được thông qua</span></p>
    </div>
  )],
  queue: ['Một hồ sơ, hai bên cùng rà soát', () => (
    <div className="review">
      <p className="who rise" style={d(1)}><Icon name="money" size={34} /><b>Tài chính</b><small>Điều khoản chi phí, thanh toán</small></p>
      <div className="doc rise"><Icon name="file" size={40} /><b>HD-2027-008</b><small>Hợp đồng dịch vụ</small><Tag tone="warn">Còn 2 ngày xử lý</Tag></div>
      <p className="who rise" style={d(2)}><Icon name="lock" size={34} /><b>Pháp chế</b><small>Điều khoản pháp lý, phạt vi phạm</small></p>
    </div>
  )],
  versions: ['Thấy rõ điều gì đã thay đổi', () => (
    <div className="diff">
      <div className="rise"><small>Bản nộp đầu</small><p>Bên A tạm ứng <mark className="del">50%</mark> giá trị hợp đồng.</p><p><mark className="del">Không quy định</mark> phạt chậm tiến độ.</p></div>
      <div className="rise" style={d(3)}><small>Bản đã sửa</small><p>Bên A tạm ứng <mark>30%</mark> giá trị hợp đồng.</p><p><mark>Có quy định</mark> phạt chậm tiến độ.</p></div>
    </div>
  )],
  contracts: ['Không để lỡ hạn hợp đồng', () => (
    <div className="timeline">
      <div className="months">
        {[['01', 320], ['02', 0], ['03', 450], ['04', 120], ['05', 0], ['06', 380]].map(([m, v], i) => (
          <p key={m}><span>{v || ''}</span><i className="rise" style={{ height: `${v / 3}px`, ...d(i) }} /><small>Tháng {m}</small></p>
        ))}
      </div>
      <p className="expire rise" style={d(7)}><Icon name="bell" size={26} /><b>HD-2026-031 hết hiệu lực sau 29 ngày</b><small>Nghĩa vụ thanh toán tính bằng triệu đồng</small></p>
    </div>
  )],
  roles: ['Mỗi vai trò một phạm vi quyền', () => (
    <div className="grid">
      {[['users', 'Người đề xuất', 'Lập, theo dõi hồ sơ của đơn vị'], ['wallet', 'Chủ ngân sách', 'Phê duyệt dự toán đơn vị'], ['gauge', 'Tài chính', 'Kiểm soát, áp dụng ngân sách'], ['lock', 'Pháp chế', 'Rà soát pháp lý hợp đồng'], ['building', 'Mua sắm', 'Quản lý nhà cung cấp'], ['key', 'Quản trị', 'Cấp quyền, cấu hình luồng']].map(([icon, name, sub], i) => (
        <p className="rise" style={d(i)} key={name}><Icon name={icon} size={30} /><b>{name}</b><small>{sub}</small></p>
      ))}
    </div>
  )],
  delegation: ['Ủy quyền có ngày kết thúc', () => (
    <div className="move">
      <p className="rise"><small>Người ủy quyền</small><b>Giám đốc Khối</b><small>Vắng mặt</small></p>
      <span className="rise" style={d(2)}><Icon name="key" size={44} /><Tag tone="info">03/01 đến 05/01/2027</Tag></span>
      <p className="rise" style={d(4)}><small>Người được ủy quyền</small><b>Phó Giám đốc Khối</b><small>Phê duyệt thay</small></p>
    </div>
  )],
  audit: ['Ai làm gì, lúc nào', () => (
    <Rows items={[
      ['Người dùng 4 giữ chỗ ngân sách', 'Dòng 6422 · 02/01/2027 09:12', 'Tạm giữ', 'info'],
      ['Người dùng 2 phê duyệt dự toán', 'Phiếu #1024 · 02/01/2027 10:05', 'Phê duyệt', 'ok'],
      ['Người dùng 1 ủy quyền phê duyệt', 'Đến 05/01/2027 · 02/01/2027 11:30', 'Ủy quyền', 'gray'],
      ['Quản trị đổi vai trò', 'Người dùng 6 · 02/01/2027 15:00', 'Đổi quyền', 'warn'],
    ]} />
  )],
};

const SCREENS = {
  cycle: 'Ngân sách · Kỳ ngân sách', compare: 'Ngân sách · Đối chiếu dự toán', variance: 'Ngân sách · Thuyết minh', attach: 'Ngân sách · Tài liệu đính kèm',
  approval: 'Ngân sách · Phê duyệt', packages: 'Ngân sách · Bộ hồ sơ trình duyệt', publish: 'Ngân sách · Phát hành', versioning: 'Ngân sách · Phiên bản',
  reserve: 'Chi tiêu · Giữ chỗ ngân sách', request: 'Chi tiêu · Đề nghị mua sắm', transfer: 'Chi tiêu · Điều chuyển', ledger: 'Chi tiêu · Sổ biến động', dashboard: 'Chi tiêu · Bảng theo dõi',
  profile: 'Nhà cung cấp · Hồ sơ', criteria: 'Nhà cung cấp · Tiêu chí đánh giá', suppliers: 'Nhà cung cấp · Kết quả đánh giá', annual: 'Nhà cung cấp · Danh sách năm',
  queue: 'Rà soát hồ sơ · Hàng chờ', review: 'Rà soát hồ sơ · Quy tắc kiểm tra', discuss: 'Rà soát hồ sơ · Trao đổi', versions: 'Rà soát hồ sơ · Đối chiếu phiên bản',
  signoff: 'Rà soát hồ sơ · Phê duyệt', contracts: 'Hợp đồng · Lịch thanh toán', remind: 'Hợp đồng · Nhắc hạn', correction: 'Hợp đồng · Đính chính',
  roles: 'Hệ thống · Vai trò', flows: 'Cấu hình · Luồng phê duyệt', delegation: 'Hệ thống · Ủy quyền', audit: 'Hệ thống · Nhật ký truy vết',
};

function Chapter({ scene }) {
  return (
    <div className="chapter">
      <div>
        <span className="rise">Phần {scene.no}</span>
        <h3 className="rise" style={d(1)}>{scene.title}</h3>
        <ul>{scene.keys.map((k, i) => <li className="rise" style={d(i + 2)} key={k}>{k}</li>)}</ul>
      </div>
      <i className="orb rise" style={d(1)}><Icon name={scene.icon} size={112} /></i>
    </div>
  );
}

function Cover({ scene, step }) {
  return (
    <div className="fx fx-cover">
      <img src={logo} alt="HSC" />
      <h3>{scene.title}</h3>
      <small>Công ty Cổ phần Chứng khoán TP.HCM</small>
      <ul className="pillars">
        {PILLARS.map(([icon, name], i) => (
          <li key={name} className={step ? 'lit' : ''} style={d(i)}><Icon name={icon} size={36} />{name}</li>
        ))}
      </ul>
    </div>
  );
}

// Một cảnh trên khung 960×540, khung ngoài thu phóng cho vừa chỗ.
export default function Screen({ scene, step }) {
  if (scene.kind === 'cover') return <Cover scene={scene} step={step} />;
  return (
    <div className="fx" style={{ '--a': scene.color }}>
      <p className="fx-crumb"><b>{scene.no}</b>{scene.title}</p>
      {scene.views.map((name, i) => {
        const on = i === step ? 'on' : '';
        if (name === 'chapter') return <div key={name} className={`fr ${on}`}><Chapter scene={scene} /></div>;
        const [head, Body] = FRAMES[name];
        return (
          <div key={name} className={`fr ${on}`}>
            <h3>{head}</h3>
            <div className="panel">
              <p className="panel-bar"><Icon name={scene.icon} size={18} />{SCREENS[name]}</p>
              <div className="panel-body">{SHOTS[name] ? <img className="shot" src={SHOTS[name]} alt="" /> : <Body />}</div>
            </div>
          </div>
        );
      })}
      <small className="fx-note">Dữ liệu minh họa</small>
    </div>
  );
}
