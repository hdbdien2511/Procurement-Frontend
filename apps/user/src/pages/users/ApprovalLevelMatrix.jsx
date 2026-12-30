import { DUTY } from '../../status';
import { DUTY_KINDS } from './model';

// Ba ô cố định để quét theo cột dọc.
export default function ApprovalLevelMatrix({ duties }) {
  return (
    <span className="levels">
      {DUTY_KINDS.map((k) => {
        const [code, name] = DUTY[k];
        const on = duties.includes(k);
        return (
          <span key={k} className={`level ${on ? code : ''}`} title={on ? name : `Không có quyền ${name}`} aria-label={on ? name : `Không có quyền ${name}`}>
            {on ? code : '—'}
          </span>
        );
      })}
    </span>
  );
}
