import { Icon } from '../icons';

// Hình thu nhỏ của màn hình, làm nổi đúng chỗ cần bấm. Chỉ để minh họa, không bấm được.
export default function GuideShot({ at, icon, label }) {
  const spot = <span className="shot-spot"><Icon name={icon} size={16} />{label}</span>;
  const line = <i />;
  return (
    <div className={`shot at-${at}`}>
      {at === 'top' && (
        <>
          <div>{line}{spot}</div>
          <div>{line}</div>
          <div>{line}</div>
        </>
      )}
      {at === 'card' && (
        <>
          <div className="shot-box">{line}</div>
          <div className="shot-box on">{line}{spot}</div>
          <div className="shot-box">{line}</div>
        </>
      )}
      {at === 'window' && (
        <div className="shot-box">
          {line}{line}
          <div>{spot}</div>
        </div>
      )}
      {at === 'table' && (
        <>
          <div className="shot-head">{line}{line}{line}</div>
          <div>{line}{line}{line}</div>
          <div className="on">{line}{spot}</div>
          <div>{line}{line}{line}</div>
        </>
      )}
      {at === 'side' && (
        <>
          <div className="shot-col">{line}{line}{line}</div>
          <div className="shot-box on">{line}{spot}</div>
        </>
      )}
    </div>
  );
}
