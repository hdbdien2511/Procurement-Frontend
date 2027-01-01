import { useEffect, useRef, useState } from 'react';

const ROUTE = ['Đề nghị', 'Ngân sách', 'Điều chuyển', 'Phê duyệt', 'Hợp đồng', 'Theo dõi'];
const AT_ROUTE = { block: 0, move: 2, supplier: 3, sign: 3, contract: 4, remind: 5 };

// Số chạy từ giá trị cũ sang giá trị mới.
function useCount(target) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return undefined;
    let frame;
    const t0 = performance.now();
    const run = (now) => {
      const k = Math.min(1, (now - t0) / 1100);
      const next = Math.round(start + (target - start) * (1 - (1 - k) ** 3));
      from.current = next;
      setValue(next);
      if (k < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

const money = (millions) => `${millions.toLocaleString('vi-VN')} triệu`;

function Meter({ amount }) {
  const value = useCount(amount);
  return (
    <div className={`st-meter ${value < 450 && value >= 300 ? 'low' : ''}`}>
      <small>Ngân sách còn lại · dòng 6422</small>
      <strong>{money(value)}</strong>
      <i><b style={{ width: `${Math.min(100, (value / 600) * 100)}%` }} /></i>
    </div>
  );
}

// Chỗ đặt các tờ giấy trên khung: [ngang, dọc].
const SPOTS = [[90, 110], [560, 90], [320, 190], [700, 230], [130, 300], [470, 320], [280, 70], [650, 370]];

function Chaos({ step }) {
  const cards = ['Bảng tính ngân sách v7', 'Thư: nhờ anh duyệt giúp', 'Hợp đồng_bản cuối (2)', 'Báo giá.pdf', 'Thư: em gửi lại ạ', 'Bảng theo dõi hạn', 'Hợp đồng_cuối thật sự', 'Ghi chú họp'];
  return (
    <div className="st-chaos">
      {cards.map((c, i) => <span key={c} className={i < 3 + step * 2 ? 'in' : ''} style={{ '--i': i, left: SPOTS[i][0], top: SPOTS[i][1] }}>{c}</span>)}
    </div>
  );
}

function Reveal({ step }) {
  const parts = ['Ngân sách', 'Đề nghị chi', 'Nhà cung cấp', 'Tờ trình', 'Hợp đồng'];
  return (
    <div className={`st-reveal s${step}`}>
      <div className="st-core"><b>HSC</b><span>eProcurement</span></div>
      {parts.map((p, i) => <span key={p} className="st-orbit" style={{ '--a': `${i * 72 - 90}deg`, '--i': i }}>{p}</span>)}
    </div>
  );
}

function Block({ step }) {
  return (
    <div className={`st-card st-request ${step >= 2 ? 'denied' : ''}`}>
      <h4>Đề nghị chi</h4>
      <p><small>Phòng ban</small><b>Phòng Công nghệ</b></p>
      <p><small>Nội dung</small><b>Thuê máy chủ</b></p>
      <p className="big"><small>Giá trị đề nghị</small><b>450 triệu</b></p>
      <p className={step >= 1 ? 'big warn' : 'big'}><small>Còn lại của dòng</small><b>300 triệu</b></p>
      {step >= 2 && <em className="st-stamp bad">Không đủ ngân sách</em>}
    </div>
  );
}

function Move({ step }) {
  const moved = step >= 2;
  return (
    <div className="st-move">
      <div className="st-card"><small>Dòng 6421 · còn dư</small><strong>{moved ? '500 triệu' : '800 triệu'}</strong></div>
      <div className={`st-flow ${step >= 1 ? 'on' : ''}`}><i /><i /><i /><span>300 triệu</span></div>
      <div className="st-card"><small>{moved ? 'Dòng 6422 · đã bổ sung' : 'Dòng 6422 · thiếu'}</small><strong>{moved ? (step >= 3 ? '150 triệu' : '600 triệu') : '300 triệu'}</strong></div>
      {step === 2 && <em className="st-stamp ok">Đã duyệt</em>}
      {step >= 3 && <em className="st-stamp ok">Đã giữ chỗ 450 triệu</em>}
    </div>
  );
}

function Supplier({ step }) {
  const list = [['Nhà cung cấp B', '78', 'B'], ['Nhà cung cấp A', '92', 'A'], ['Nhà cung cấp D', '61', 'C']];
  return (
    <div className="st-suppliers">
      {list.map(([name, score, grade], i) => (
        <div key={name} className={`st-card ${grade === 'A' && step >= 3 ? 'picked' : ''}`} style={{ '--i': i }}>
          <b>{name}</b>
          <strong>{step >= 1 ? score : '?'}</strong>
          <small>{step >= 1 ? `Hạng ${grade}` : 'Chờ đánh giá'}</small>
          {step >= 2 && grade !== 'C' && <span>Trong danh sách năm</span>}
        </div>
      ))}
    </div>
  );
}

function Sign({ step }) {
  const people = [['Trưởng đơn vị', 'Xem xét'], ['Tài chính', 'Rà soát'], ['Người có thẩm quyền', 'Quyết định']];
  const done = [0, 2, 3, 3][step];
  return (
    <div className="st-sign">
      {people.map(([who, what], i) => (
        <div key={who} className={`st-card ${i < done ? 'done' : i === done ? 'now' : ''}`} style={{ '--i': i }}>
          <span className="st-seal">{i < done ? '✓' : i + 1}</span>
          <b>{who}</b>
          <small>{what}</small>
        </div>
      ))}
      {step >= 3 && <p className="st-chip">Ủy quyền khi vắng mặt</p>}
    </div>
  );
}

function Contract({ step }) {
  return (
    <div className="st-card st-doc">
      <h4>Hợp đồng thuê máy chủ</h4>
      <i /><i />
      <p>Điều 4. Thanh toán: tạm ứng <del className={step >= 1 ? 'on' : ''}>50%</del>{step >= 1 && <ins>30%</ins>} giá trị hợp đồng.</p>
      <i /><i />
      {step >= 2 && <p><ins>Điều 9. Phạt chậm tiến độ theo mỗi ngày trễ.</ins></p>}
      <i />
      <span className={`st-tag fin ${step >= 1 ? 'in' : ''}`}>Tài chính</span>
      <span className={`st-tag law ${step >= 2 ? 'in' : ''}`}>Pháp chế</span>
      {step >= 3 && <span className="st-tag ver in">So sánh phiên bản 1 · 2</span>}
    </div>
  );
}

function Remind({ step }) {
  const months = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  const on = [0, 5, 10, 11][step];
  return (
    <div className="st-remind">
      <div className="st-months">{months.map((m, i) => <span key={m} className={i <= on ? 'on' : ''} style={{ '--i': i }}>{m}</span>)}</div>
      {step >= 2 && (
        <div className="st-card st-toast">
          <b>Hợp đồng thuê máy chủ sắp hết hiệu lực</b>
          <small>Còn 30 ngày · mở hồ sơ để chuẩn bị gia hạn</small>
        </div>
      )}
    </div>
  );
}

function Finale({ step }) {
  return (
    <div className="st-finale">
      <div className="st-path">
        {ROUTE.map((r, i) => <span key={r} style={{ '--i': i }}>{r}</span>)}
      </div>
      {step >= 3 && <p>Ngân sách · Nhà cung cấp · Tờ trình · Hợp đồng</p>}
    </div>
  );
}

const VIEWS = { chaos: Chaos, reveal: Reveal, block: Block, move: Move, supplier: Supplier, sign: Sign, contract: Contract, remind: Remind, finale: Finale };
// Góc máy theo từng câu: [phóng to, dịch ngang, dịch dọc].
const CAMERA = {
  chaos: [[1.12, 0, 0], [1, 0, 0], [1.05, 20, 0], [0.94, 0, 0]],
  reveal: [[1.3, 0, 0], [1.1, 0, 0], [1, 0, 0], [1.06, 0, 0]],
  block: [[1, 0, 0], [1.14, 0, -30], [1.06, 0, 0], [1, 0, 0]],
  move: [[1, 0, 0], [1.06, 0, 0], [1.1, -20, 0], [1, 0, 0]],
  supplier: [[1.06, 0, 0], [1, 0, 0], [1.06, 0, -10], [1.14, 0, 0]],
  sign: [[1.1, 130, 0], [1.08, 0, 0], [1.12, -130, 0], [1, 0, 0]],
  contract: [[1, 0, 0], [1.3, 0, 10], [1.22, 0, -40], [1, 0, 0]],
  remind: [[1, 0, 0], [1.08, 0, 0], [1.14, 0, -30], [1, 0, 0]],
  finale: [[1.1, 0, 0], [1.04, 0, 0], [1, 0, 0], [1.06, 0, 0]],
};

// Một cảnh trên khung 960×540, khung ngoài thu phóng cho vừa chỗ.
export default function Screen({ scene, step }) {
  const View = VIEWS[scene.kind];
  const [zoom, x, y] = CAMERA[scene.kind][step];
  const route = AT_ROUTE[scene.kind];
  const big = scene.big?.[step];
  return (
    <div className={`st k-${scene.kind} b${step}`}>
      <div className="st-camera" style={{ transform: `translate(${x}px, ${y}px) scale(${zoom})` }}>
        <View step={step} />
      </div>
      {route !== undefined && (
        <ol className="st-route">
          {ROUTE.map((r, i) => <li key={r} className={i < route ? 'done' : i === route ? 'now' : ''}>{r}</li>)}
        </ol>
      )}
      {scene.budget && <Meter amount={scene.budget[step]} />}
      <h3 className="st-title">{scene.title}</h3>
      {big && <p className="st-big" key={big}>{big}</p>}
      <small className="st-demo">Dữ liệu minh họa</small>
    </div>
  );
}
