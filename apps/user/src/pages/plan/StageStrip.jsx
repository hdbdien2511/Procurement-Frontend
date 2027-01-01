import { Icon } from '../../icons';
import { LEVEL_LABEL } from './PackagePanel';

// 7 bước của quy trình ngân sách v1.1. Chặng do máy chủ tính; các bước duyệt chi tiết ở thanh luồng bên dưới.
const STAGES = ['Khởi tạo kỳ', 'Phát hành', 'Lập chi tiết', 'Duyệt cấp Khối', 'FAD tổng hợp', 'Phê duyệt cấp cao', 'Ban hành và khóa'];

export default function StageStrip({ stage }) {
  return (
    <section className="card flowbar" aria-label="Chặng của kỳ ngân sách">
      <ol className="wf-steps stages">
        {STAGES.map((name, i) => {
          const n = i + 1;
          const state = n < stage.current || (stage.done && n === stage.current) ? 'done' : n === stage.current ? 'current' : 'todo';
          return (
            <li key={name} className={`is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <b aria-hidden="true">{state === 'done' ? <Icon name="check" size={14} /> : n}</b>
              <div>
                <span>{name}</span>
                {state === 'current' && stage.level && <small>{`Chờ ${LEVEL_LABEL[stage.level]}`}</small>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
