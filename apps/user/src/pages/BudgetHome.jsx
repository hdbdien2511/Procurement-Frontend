import { PageHead } from '../ui';
import { GuideButton, ProcessSteps } from './BudgetGuide';
import CycleProgress from './plan/CycleProgress';

// Trang vào của tab Ngân sách: quy trình các bước, tổng quan kỳ và nút xem hướng dẫn.
export default function BudgetHome({ allowed }) {
  return (
    <>
      <PageHead title="Tổng quan kỳ ngân sách" note="Quy trình, tiến độ và việc đang chờ bạn trong kỳ.">
        <GuideButton allowed={allowed} />
      </PageHead>
      <ProcessSteps allowed={allowed} />
      <CycleProgress />
    </>
  );
}
