import { PageHead } from '../ui';
import { GuideButton } from './BudgetGuide';
import CycleProgress from './plan/CycleProgress';

// Trang vào của tab Ngân sách: tổng quan kỳ; quy trình các bước nằm trong Hướng dẫn nhanh.
export default function BudgetHome({ allowed }) {
  return (
    <>
      <PageHead title="Tổng quan kỳ ngân sách" note="Tiến độ và việc đang chờ bạn trong kỳ.">
        <GuideButton allowed={allowed} />
      </PageHead>
      <CycleProgress canManage={allowed.includes('/budget-cycles')} />
    </>
  );
}
