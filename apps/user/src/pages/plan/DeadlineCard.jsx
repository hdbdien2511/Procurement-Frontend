const DEADLINES = [
  ['departmentSubmit', 'Phòng ban nộp'],
  ['fadReview', 'FAD rà soát'],
  ['groupApproval', 'Khối duyệt'],
  ['seniorApproval', 'Phê duyệt cấp cao'],
];
const day = (s) => s.split('-').reverse().join('/');
// Còn từ 7 ngày trở xuống.
const soon = (date, today) => date >= today && (Date.parse(date) - Date.parse(today)) / 86400000 <= 7;

export default function DeadlineCard({ cycle }) {
  const today = new Date().toLocaleDateString('en-CA');
  const open = cycle?.status === 'OPEN';
  const rows = DEADLINES.filter(([key]) => cycle?.deadlines?.[key]);
  return (
    <section className="card">
      <h3>Mốc hạn</h3>
      {!rows.length && <p className="muted">Chưa đặt hạn nào.</p>}
      <ul className="side-list">
        {rows.map(([key, label]) => {
          const date = cycle.deadlines[key];
          return (
            <li key={key}>
              <span>{label}</span>
              <b className={open && date < today ? 'neg' : ''}>{day(date)}</b>
              {open && soon(date, today) && <span className="badge PENDING">Sắp đến hạn</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
