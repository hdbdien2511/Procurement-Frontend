import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import { Badge } from '../../status';
import People from './People';
import { compact } from '../../workspace';
import PlanLink from './PlanLink';
import { UnitSwitch, useUnit } from './unit';

const vnDate = (s) => (s ? s.split('-').reverse().join('/') : '-');
const released = (d) => d.planId && !d.fadDraft;

// Forecast của từng Phòng ban đang ở đâu.
export function forecastState(d) {
  const f = d.forecast;
  if (!f) return ['DRAFT', 'Chưa lập forecast'];
  if (f.decision === 'RETURNED') return ['RETURNED', 'Bị trả lại'];
  if (f.decision === 'REJECTED') return ['REJECTED', 'Bị từ chối đợt này'];
  if (f.problem) return ['PENDING', 'Chưa đủ điều kiện'];
  return ['APPROVED', 'Đủ forecast'];
}

export function ForecastNote({ d }) {
  const f = d.forecast;
  return (
    <>
      {f?.decision && <small>{f.reason}</small>}
      {f && !f.decision && f.problem && <small>{f.problem}</small>}
      {f?.stale && <small>Có thực chi mới, cần tính lại</small>}
    </>
  );
}

// Bảng Phòng ban của bước lập forecast.
export function Prepare({ cycle, divisions, canDraft, onForecast }) {
  const locked = cycle.publishRequest?.divisions || [];
  const unit = useUnit();
  // Đủ 12 tháng thì không còn gì để ước, chỉ hiện cột ước khi có Phòng ban thiếu tháng.
  const estimating = divisions.some((d) => !(d.actualMonths === 0 || d.actualMonths >= 12));
  return (
    <>
    <UnitSwitch />
    <div className="table-scroll">
      <table className="dept-table">
        <thead><tr><th>Phòng ban</th><th>Tình trạng</th><th className="num">{`Thực chi ${cycle.year - 1}`}</th>{estimating && <th className="num">{`Ước cả năm ${cycle.year - 1}`}</th>}<th className="num">{`Forecast ${cycle.year}`}</th><th>Thao tác</th></tr></thead>
        <tbody>
          {divisions.map((d) => (
            <tr key={d.code}>
              <td><b>{d.code}</b><small>{d.name}</small></td>
              <td>
                {released(d) ? <><Badge status={d.status} /> Đã phát hành</> : <><span className={`badge ${forecastState(d)[0]}`}>{forecastState(d)[1]}</span><ForecastNote d={d} />{locked.includes(d.code) && <small>Đang chờ duyệt phát hành, số đang khóa. Rút lại yêu cầu ở bước phát hành mới lập được.</small>}</>}
              </td>
              <td className="num">{unit.show(d.actual)}<small>{d.actualMonths >= 12 ? 'Đủ 12 tháng' : d.actualMonths ? `Mới có ${d.actualMonths} tháng` : 'Chưa có thực chi'}</small></td>
              {estimating && <td className="num">{d.forecast && d.actualMonths < 12 ? unit.show(d.forecast.estimate) : '-'}</td>}
              <td className="num">{d.forecast ? unit.show(d.forecast.total) : '-'}</td>
              <td className="row-actions">
                {released(d) && <PlanLink className="btn outline" to={`/plans/${d.planId}`}>Mở phiếu</PlanLink>}
                <button type="button" className={!released(d) && !d.forecast && canDraft && !locked.includes(d.code) ? '' : 'outline'} onClick={() => onForecast(d.code)}>{d.forecast || released(d) || locked.includes(d.code) ? 'Xem forecast' : 'Lập forecast'}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

// Đường đi của một lần phát hành: trình, duyệt, Phòng ban nhận. Ai làm từng chặng ghi đích danh.
function ReleaseTrack({ cycle, divisions, people }) {
  const request = cycle.publishRequest;
  const direct = divisions.length > 0 && divisions.every((d) => d.direct);
  const done = divisions.length > 0 && divisions.every(released);
  const receivers = [...new Set(divisions.filter((d) => (request ? request.divisions.includes(d.code) : !released(d))).flatMap((d) => d.receivers))];
  const legs = [
    {
      title: 'Trình phát hành',
      state: request || done ? 'done' : 'now',
      who: request ? [request.byName] : people?.preparers?.map((p) => p.name),
      note: request ? `Đã trình lúc ${new Date(request.at).toLocaleString('vi-VN')}` : 'Một trong những người sau',
    },
    !direct && {
      title: 'Duyệt phát hành',
      state: done ? 'done' : request ? 'now' : 'next',
      who: people?.approvers?.map((p) => p.name),
      note: request ? 'Đang chờ một trong những người sau duyệt' : 'Một người khác người trình',
    },
    { title: 'Phòng ban nhận phiếu', state: done ? 'done' : 'next', who: receivers, note: 'Nhận thư và thông báo' },
  ].filter(Boolean);
  return (
    <ol className="release-track">
      {legs.map((leg, i) => (
        <li key={leg.title} className={`is-${leg.state}`}>
          <h5><b aria-hidden="true">{leg.state === 'done' ? <Icon name="check" size={14} /> : i + 1}</b>{leg.title}</h5>
          <small>{leg.note}</small>
          {!done && <People names={leg.who} />}
        </li>
      ))}
    </ol>
  );
}

// Năm việc của một kỳ, làm từ trên xuống. Mỗi việc ghi ai làm, làm gì, xong thì sang đâu.
export default function CycleTasks({ cycle, divisions, people, onEdit, onActuals, onForecast, onPublish, onLock }) {
  const { user } = useAuth();
  const [opened, setOpened] = useState(null);
  const closed = cycle.status === 'CLOSED';
  const request = cycle.publishRequest;
  const mine = request?.by === user.id;
  const total = divisions.length;
  const releasedCount = divisions.filter(released).length;
  const open = divisions.filter((d) => !released(d));
  const ready = open.filter((d) => d.forecast && !d.forecast.problem).length;
  const due = cycle.deadlines.departmentSubmit;
  const hasActuals = cycle.previousActualDivisions > 0;
  const allReleased = total > 0 && releasedCount === total;
  const preparers = people?.preparers?.map((p) => p.name);
  const submitted = divisions.filter((d) => released(d) && !['DRAFT', 'RETURNED'].includes(d.status)).length;
  const canDraft = !closed && Boolean(people?.preparers?.some((p) => p.id === user.id));

  const allForecast = allReleased || (open.length > 0 && ready === open.length);

  let current = 4;
  if (closed) current = 0;
  else if (request) current = 3;
  else if (!due && !releasedCount) current = 1;
  else if (!hasActuals && !releasedCount) current = 2;
  else if (!allReleased) current = ready || releasedCount ? 3 : 2;

  const look = (n) => (n === current ? '' : 'outline');
  let publishLabel = 'Chọn Phòng ban để phát hành';
  if (request) publishLabel = mine ? 'Xem yêu cầu đã trình' : 'Xem số và duyệt';

  const tasks = [
    {
      title: 'Đặt hạn nộp và ngưỡng giải trình',
      state: due ? ['APPROVED', 'Đã đặt hạn'] : ['PENDING', 'Chưa đặt hạn'],
      figure: `Ngưỡng: >${cycle.variancePct}%`,
      done: Boolean(due),
      who: preparers,
      detail: <p>{due ? `Phòng ban nộp trước ${vnDate(due)}.` : 'Chưa đặt hạn Phòng ban nộp.'} {`Forecast tăng quá ${cycle.variancePct}% so với ước năm trước, hoặc là mã mới, thì phải giải trình.`}</p>,
      actions: !closed && <button type="button" className={look(1)} onClick={onEdit}><Icon name="pencil" size={16} /> Sửa hạn và ngưỡng</button>,
    },
    {
      title: `Tổng hợp thực chi và lập forecast ${cycle.year}`,
      state: !hasActuals ? ['PENDING', 'Chưa có thực chi'] : allForecast ? ['APPROVED', 'Đã lập đủ'] : ['PENDING', 'Còn thiếu'],
      figure: `${ready + releasedCount}/${total} Phòng ban đủ`,
      bodyLabel: 'danh sách Phòng ban',
      done: allForecast,
      who: preparers,
      detail: (
        <>
          <p>{hasActuals
            ? `Đã có thực chi năm ${cycle.year - 1} của ${cycle.previousActualDivisions} Phòng ban, tổng ${money(cycle.previousActual)} VND.`
            : `Chưa có thực chi năm ${cycle.year - 1}. Nạp thực chi để hệ thống tự tính forecast, nếu không thì FAD phải nhập tay kèm giải trình.`}</p>
          <p>{request
            ? `Đang chờ duyệt phát hành, người trình không sửa được. ${mine ? 'Muốn sửa thì rút lại yêu cầu ở bước 3.' : 'Người duyệt mở forecast để rà soát và chỉnh.'}`
            : `Hệ thống ước cả năm ${cycle.year - 1} từ thực chi rồi đề xuất số ${cycle.year}. Bắt buộc có forecast mới phát hành được.`}</p>
        </>
      ),
      actions: <button type="button" className={look(2)} onClick={onActuals}><Icon name="upload" size={16} /> {hasActuals ? 'Xem số đã nạp' : 'Nạp thực chi'}</button>,
      body: total > 0 && <Prepare cycle={cycle} divisions={divisions} canDraft={canDraft} onForecast={onForecast} />,
    },
    {
      title: 'Phát hành cho Phòng ban lập dự toán',
      state: request ? ['PENDING', 'Chờ duyệt phát hành'] : allReleased ? ['APPROVED', 'Đã phát hành'] : ['DRAFT', 'Chưa phát hành'],
      figure: `${releasedCount}/${total} Phòng ban`,
      bodyLabel: 'đường đi phát hành',
      body: total > 0 && <ReleaseTrack cycle={cycle} divisions={divisions} people={people} />,
      done: allReleased,
      detail: (
        <>
          <p>{total ? `Đã phát hành ${releasedCount}/${total} Phòng ban.` : 'Chưa Phòng ban nào bật Lập ngân sách. Bật ở màn Khối, Phòng ban.'}</p>
          {request && <p><b>{`Đang chờ duyệt: ${request.divisions.join(', ')}.`}</b></p>}
        </>
      ),
      actions: !closed && <button type="button" className={look(3)} onClick={onPublish}>{publishLabel}</button>,
    },
    {
      title: 'Theo dõi, tổng hợp và khóa kỳ',
      state: closed ? ['APPROVED', 'Đã khóa kỳ'] : ['DRAFT', 'Chờ hoàn thành'],
      figure: `${submitted}/${total} đã nộp`,
      done: closed,
      who: preparers,
      detail: <p>{closed ? 'Kỳ đã khóa, không mở lại được.' : 'Xem Phòng ban nào đã nộp, lập gói trình. Khóa kỳ khi không chờ thêm Phòng ban nào.'}</p>,
      actions: (
        <>
          <Link className={`btn ${look(4)}`} to="/consolidation">Xem tổng hợp</Link>
          {cycle.status === 'OPEN' && <button type="button" className="danger" onClick={onLock}>Khóa kỳ</button>}
        </>
      ),
    },
  ];

  return (
    <ol className="step-rows">
      {tasks.map((t, i) => {
        const now = i + 1 === current;
        const shown = opened === i;
        return (
          <li key={t.title} className={now ? 'is-current' : ''} aria-current={now ? 'step' : undefined}>
            <b className="step-no" aria-hidden="true">{String(i + 1).padStart(2, '0')}</b>
            <div className="task-text">
              <h4>{t.title}</h4>
              {t.detail}
              {'who' in t && !t.done && <p className="task-who"><span>Người thực hiện:</span> <People names={t.who} /></p>}
              {t.body && <button type="button" className="link-btn" aria-expanded={shown} onClick={() => setOpened(shown ? null : i)}>{`${shown ? 'Ẩn' : 'Xem'} ${t.bodyLabel}`}</button>}
            </div>
            <div className="step-state">
              <span className={`badge ${t.state[0]}`}>{t.state[1]}</span>
              {t.figure && <small>{t.figure}</small>}
            </div>
            <div className="task-actions">{t.actions}</div>
            {t.body && shown && <div className="task-body">{t.body}</div>}
          </li>
        );
      })}
    </ol>
  );
}
