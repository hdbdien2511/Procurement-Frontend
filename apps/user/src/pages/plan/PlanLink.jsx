// Liên kết mở phiếu có nhớ nơi đi từ đó, để màn phiếu quay lại đúng chỗ.
import { Link, useLocation } from 'react-router-dom';

export default function PlanLink({ back, ...props }) {
  const { pathname, search } = useLocation();
  return <Link {...props} state={{ back: back || pathname + search }} />;
}
