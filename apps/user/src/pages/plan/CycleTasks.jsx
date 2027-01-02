import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../../api';
import { useAuth } from '../../auth';
import { Icon } from '../../icons';
import { Badge } from '../../status';
import DivisionDetail from './DivisionDetail';
import People from './People';
import { compact } from '../../workspace';

const vnDate = (s) => (s ? s.split('-').reverse().join('/') : '-');
const released = (d) => d.planId && !d.fadDraft;

// Bảng Phòng ban của bước chuẩn bị số: tạo bản nháp, mở phiếu để nhập, xem so với thực chi.
function Prepare({ cycle, divisions, canDraft, onError }) {
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState('');
  const locked = cycle.publishRequest?.divisions || [];

  const draft = async (code) => {
    setBusy(code);
    onError('');
    try {
      await api(`/budget-cycles/${cycle.id}/draft`, { method: 'POST', body: { divisions: [code] } });
      const list = await api(`/budget-cycles/${cycle.id}/divisions`);
      navigate(`/plans/${list.find((d) => d.code === code).planId}`);
    } catch (e) {
      onError(e.message);
      setBusy('');
    }
  };

  return (
    <div className="table-scroll">
      <table className="dept-table">
        <thead><tr><th>Phòng ban</th><th>Tình trạng</th><th className="num">{`Thực chi ${cycle.year - 1}`}</th><th className="num">{`Dự kiến ${cycle.year}`}</th><th>Thao tác</th></tr></thead>
        {divisions.map((d) => (
          <tbody key={d.code}>
            <tr>
              <td><b>{d.code}</b><small>{d.name}</small></td>
              <td>
                {!d.planId && 'Chưa có số'}
                {d.planId && d.fadDraft && (locked.includes(d.code) ? 'Bản nháp, đang khóa chờ duyệt' : 'Bản nháp FAD')}
                {released(d) && <><Badge status={d.status} /> Đã phát hành</>}
              </td>
              <td className="num">{money(d.actual)}</td>
              <td className="num">{d.planId ? money(d.total) : '-'}</td>
              <td className="row-actions">
                <button type="button" className="outline" aria-expanded={detail === d.code} onClick={() => setDetail(detail === d.code ? null : d.code)}>{detail === d.code ? 'Ẩn chi tiết' : 'Xem chi tiết'}</button>
                {d.planId && <Link className="btn outline" to={`/plans/${d.planId}`}>{d.fadDraft && !locked.includes(d.code) ? 'Nhập số' : 'Mở phiếu'}</Link>}
                {!d.planId && canDraft && !locked.includes(d.code) && <button type="button" disabled={busy === d.code} data-why="Đang tạo bản nháp." onClick={() => void draft(d.code)}>Nhập số dự kiến</button>}
              </td>
            </tr>
            {detail === d.code && <tr><td colSpan={5}><DivisionDetail cycle={cycle} code={d.code} /></td></tr>}
          </tbody>
        ))}
      </table>
    </div>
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
export default function CycleTasks({ cycle, divisions, people, onEdit, onActuals, onPublish, onLock, onError }) {
  const { user } = useAuth();
  const [opened, setOpened] = useState(null);
  const closed = cycle.status === 'CLOSED';
  const request = cycle.publishRequest;
  const mine = request?.by === user.id;
  const total = divisions.length;
  const releasedCount = divisions.filter(released).length;
  const drafts = divisions.filter((d) => d.fadDraft);
  const filled = drafts.filter((d) => d.lineCount > 0).length;
  const due = cycle.deadlines.departmentSubmit;
  const hasActuals = cycle.previousActualDivisions > 0;
  const allReleased = total > 0 && releasedCount === total;
  const preparers = people?.preparers?.map((p) => p.name);
  const submitted = divisions.filter((d) => released(d) && !['DRAFT', 'RETURNED'].includes(d.status)).length;
  const canDraft = !closed && Boolean(people?.preparers?.some((p) => p.id === user.id));

  let current = 5;
  if (closed) current = 0;
  else if (request) current = 4;
  else if (!due && !releasedCount) current = 1;
  else if (!hasActuals && !releasedCount) current = 2;
  else if (!allReleased) current = drafts.length || releasedCount ? 4 : 3;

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
      detail: <p>{due ? `Phòng ban nộp trước ${vnDate(due)}.` : 'Chưa đặt hạn Phòng ban nộp.'} {`Lệch quá ${cycle.variancePct}% so với thực chi thì phải giải trình.`}</p>,
      actions: !closed && <button type="button" className={look(1)} onClick={onEdit}>Sửa hạn và ngưỡng</button>,
    },
    {
      title: 'Nạp thực chi năm trước làm số so sánh',
      state: hasActuals ? ['APPROVED', 'Đã nạp thực chi'] : ['PENDING', 'Chưa có thực chi'],
      figure: hasActuals ? `Thực chi ${cycle.year - 1}: ${compact(cycle.previousActual)}` : '',
      done: hasActuals,
      who: preparers,
      detail: <p>{hasActuals
        ? `Đã có thực chi năm ${cycle.year - 1} của ${cycle.previousActualDivisions} Phòng ban, tổng ${money(cycle.previousActual)} VND.`
        : `Chưa có thực chi năm ${cycle.year - 1}. Vẫn phát hành được, nhưng phiếu không có số để so sánh.`}</p>,
      actions: <button type="button" className={look(2)} onClick={onActuals}>{hasActuals ? 'Xem số đã nạp' : 'Nạp thực chi'}</button>,
    },
    {
      title: `FAD chuẩn bị số dự kiến ${cycle.year}`,
      state: ['DRAFT', 'Không bắt buộc'],
      figure: `${filled}/${total} Phòng ban đã có số`,
      bodyLabel: 'danh sách Phòng ban',
      done: filled > 0 || allReleased,
      who: preparers,
      detail: <p>{request
        ? `Số đang khóa để người duyệt xem đúng số sẽ phát hành. ${mine ? 'Muốn sửa thì rút lại yêu cầu ở bước 4.' : ''}`
        : 'Bấm Nhập số dự kiến ở từng Phòng ban. Bản nháp chỉ FAD thấy. Bỏ qua bước này thì Phòng ban nhận phiếu trống và tự điền.'}</p>,
      body: total > 0 && <Prepare cycle={cycle} divisions={divisions} canDraft={canDraft} onError={onError} />,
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
      actions: !closed && <button type="button" className={look(4)} onClick={onPublish}>{publishLabel}</button>,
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
          <Link className={`btn ${look(5)}`} to="/consolidation">Xem tổng hợp</Link>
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
