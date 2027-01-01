import { Icon } from '../../icons';
import { LEVEL_LABEL } from './PackagePanel';

// Mẫu 03: 7 chặng của quy trình ngân sách v1.1 (máy chủ tính) gom thành 5 chặng hiển thị.
const GROUPS = ['Lập dự toán', 'Rà soát & Kiểm soát (FAD)', 'Phê duyệt (CEO)', 'HĐQT & ĐHĐCĐ phê duyệt', 'Áp dụng chính thức'];
const DETAIL = ['Khởi tạo kỳ', 'Phát hành', 'Lập chi tiết', 'Duyệt cấp Khối', 'FAD tổng hợp', 'Phê duyệt cấp cao', 'Ban hành và khóa'];

const groupOf = ({ current, level }) => {
  if (current <= 3) return 1;
  if (current <= 5) return 2;
  if (current === 6) return level === 'BOARD' || level === 'AGM' ? 4 : 3;
  return 5;
};

export default function StageStrip({ stage }) {
  const at = groupOf(stage);
  return (
    <section className="stagebar" aria-label="Chặng của kỳ ngân sách">
      <ol className="chevrons">
        {GROUPS.map((name, i) => {
          const n = i + 1;
          const state = n < at || (stage.done && n === at) ? 'done' : n === at ? 'current' : 'todo';
          return (
            <li key={name} className={`is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <b aria-hidden="true">{state === 'done' ? <Icon name="check" size={14} /> : n}</b>
              <div>
                <span>{name}</span>
                {state === 'current' && <small>{stage.level ? `Chờ ${LEVEL_LABEL[stage.level]}` : DETAIL[stage.current - 1]}</small>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
