// Đích danh người phụ trách: chữ cái đầu và họ tên.
export default function People({ names, empty = 'Chưa có ai. Quản trị gán người vào vai trò.' }) {
  if (!names) return <span className="muted">Đang tải...</span>;
  if (!names.length) return <span className="neg">{empty}</span>;
  return (
    <span className="people">
      {names.map((name) => <span key={name} className="person"><b aria-hidden="true">{name.trim().split(/\s+/).pop().charAt(0)}</b>{name}</span>)}
    </span>
  );
}
