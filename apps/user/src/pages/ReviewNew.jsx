import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { checkFiles, encodeFiles, useMeta, useSubmit } from '../review';
import { Alerts, Skeleton } from '../ui';
import AutoRoutingPreviewBar, { routeSteps } from './review/AutoRoutingPreviewBar';
import DocumentPreviewHub from './review/DocumentPreviewHub';
import SubmissionFooterBar from './review/SubmissionFooterBar';
import SubmissionFormColumn from './review/SubmissionFormColumn';
import { CHECKLIST, checklistState, isMainKind, nextKind } from './review/checklist';

const EMPTY = {
  docType: '', title: '', urgent: false, urgentReason: '', neededBy: '', prCode: '', budgetCode: '',
  amount: '', currency: 'VND', supplierName: '', contractKind: '',
};
let fileNo = 0;

export default function ReviewNew() {
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const draftKey = `reviewDraft:${user.id}`;
  const [form, setForm] = useState(() => {
    try {
      return { ...EMPTY, ...JSON.parse(localStorage.getItem(draftKey)) };
    } catch {
      return EMPTY;
    }
  });
  const [entries, setEntries] = useState([]);
  const [missingReason, setMissingReason] = useState('');
  const [sources, setSources] = useState([]);
  const [source, setSource] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [route, setRoute] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, submit } = useSubmit();
  const meta = useMeta(setError);

  const isContract = form.docType === 'HOP_DONG' || form.docType === 'PHU_LUC';
  const linked = isContract ? sources.find((s) => String(s.id) === source) : null;

  useEffect(() => {
    api('/review/cases?scope=mine')
      .then((list) => setSources(list.filter((c) => c.docType === 'TO_TRINH' && !['TU_CHOI', 'DA_HUY', 'DA_GOP', 'KHONG_DUYET'].includes(c.status))))
      .catch(() => setSources([]));
    if (can('supplier.view')) {
      api('/suppliers').then((list) => setSuppliers(list.filter((s) => s.status === 'ACTIVE'))).catch(() => setSuppliers([]));
    }
  }, []);

  useEffect(() => {
    setRoute(null);
    setRouteError('');
    if (!form.docType) return undefined;
    let live = true;
    api(`/review/route-preview?docType=${form.docType}`)
      .then((r) => { if (live) setRoute(r); })
      .catch((e) => { if (live) setRouteError(e.message); });
    return () => { live = false; };
  }, [form.docType]);

  const change = (next) => { setForm(next); setSaved(false); };

  // Trùng tên tệp thì bản chọn sau thay bản trước.
  const addFiles = (files, main) => setEntries((current) => {
    let next = current;
    for (const file of files) {
      const rest = next.filter((e) => e.file.name.toLowerCase() !== file.name.toLowerCase());
      const old = next.find((e) => !rest.includes(e));
      fileNo += 1;
      // Kéo vào khu nào thì tệp thuộc khu đó.
      const mainKind = CHECKLIST[form.docType]?.[0][0];
      const related = () => {
        const guess = nextKind(form.docType, rest, linked);
        return isMainKind(guess) ? 'other' : guess;
      };
      const kind = old && isMainKind(old.kind) === main ? old.kind : main ? mainKind || 'draft' : related();
      next = [...rest, { id: fileNo, file, kind }];
    }
    return next;
  });

  const changeType = (docType) => {
    change({ ...form, docType });
    setSource('');
    setEntries((current) => current.reduce((list, e) => [...list, { ...e, kind: nextKind(docType, list, null) }], []));
  };

  // Chọn tờ trình nguồn thì lấy lại số liệu đã khai, người dùng vẫn sửa được.
  const inherit = async (id) => {
    setSource(id);
    if (!id) return;
    try {
      const d = await api(`/review/cases/${id}`);
      setForm((f) => ({
        ...f,
        title: f.title || `${f.docType === 'PHU_LUC' ? 'Phụ lục' : 'Hợp đồng'} - ${d.title}`.slice(0, 250),
        amount: d.amount === null ? '' : String(d.amount),
        currency: d.currency || 'VND',
        supplierName: d.supplierName || '',
        prCode: d.prCode || '',
        budgetCode: d.budgetCode || '',
      }));
    } catch (e) {
      setError(e.message);
    }
  };

  if (!meta) return error ? <Alerts error={error} /> : <Skeleton />;

  const userName = user.fullName.replace(/\s*\(.*\)$/, '');
  const docTypes = meta.docTypes.filter((t) => can(t.code === 'TO_TRINH' ? 'review.submit' : 'review.submit_contract'));
  const items = checklistState(form.docType, entries, linked);
  const missing = items.filter((i) => i.files.length < i.need);
  const steps = routeSteps(route, userName);
  const title = form.title.trim();
  const problems = [
    [!form.docType, 'Chọn loại hồ sơ.'],
    [title.length < 5, 'Tiêu đề từ 5 ký tự.'],
    [form.urgent && !form.urgentReason.trim(), 'Ghi lý do khẩn.'],
    [!form.neededBy, 'Chọn ngày cần ký.'],
    [!(Number(form.amount) > 0), 'Nhập giá trị hồ sơ.'],
    [!form.supplierName.trim(), 'Nhập nhà cung cấp hoặc đối tác.'],
    [!form.budgetCode.trim(), 'Nhập mã ngân sách / chi phí.'],
    [!entries.length, 'Đính kèm ít nhất một tệp.'],
    [Boolean(checkFiles(entries.map((e) => e.file), meta.limits)), 'Tệp đính kèm chưa hợp lệ.'],
    [missing.length > 0 && missingReason.trim().length < 5, 'Bổ sung chứng từ còn thiếu hoặc ghi lý do.'],
    [!route, 'Chưa xem được luồng xử lý.'],
    [steps.some((s) => !s.people.length), 'Có bước chưa có người xử lý.'],
  ].filter(([bad]) => bad).map(([, text]) => text);

  const checklistNote = () => [
    'Checklist chứng từ:',
    ...items.map((i) => {
      const state = i.files.length >= i.need ? (i.files.length ? 'Đủ' : 'Không có') : 'Thiếu';
      return `- [${state}] ${i.name}: ${i.files.map((f) => f.name).join(', ') || '-'}`;
    }),
    ...(missing.length ? [`Lý do thiếu: ${missingReason.trim()}`] : []),
  ].join('\n').slice(0, 5000);

  const send = (e) => {
    e.preventDefault();
    if (problems.length) return;
    void submit(async () => {
      const r = await api('/review/cases', {
        method: 'POST',
        body: {
          docType: form.docType,
          contractKind: (isContract && form.contractKind) || null,
          title,
          urgent: form.urgent,
          urgentReason: form.urgent ? form.urgentReason.trim() : null,
          neededBy: form.neededBy,
          prCode: form.prCode.trim() || null,
          budgetCode: form.budgetCode.trim(),
          amount: Number(form.amount),
          currency: form.currency,
          supplierName: form.supplierName.trim(),
          sourceCaseId: linked ? linked.id : null,
          note: checklistNote(),
          files: (await encodeFiles(entries.map((x) => x.file))).map((f, i) => ({ ...f, related: !isMainKind(entries[i].kind) })),
        },
      });
      localStorage.removeItem(draftKey);
      navigate(`/review/cases/${r.id}`);
    });
  };

  return (
    <form onSubmit={send}>
      <div className="page-head">
        <div>
          <h2>Gửi hồ sơ rà soát <span className="badge NEW">Mẫu 01 • Split-View</span></h2>
          <small>* là thông tin bắt buộc · Tự động định tuyến luồng xử lý theo Loại hồ sơ</small>
        </div>
        <button type="button" className="icon-btn" onClick={() => navigate('/review')} aria-label="Đóng" title="Đóng"><Icon name="close" /></button>
      </div>
      <Alerts error={error} />
      <div className="split">
        <SubmissionFormColumn
          form={form} setForm={change} docTypes={docTypes} contractKinds={meta.contractKinds || []} suppliers={suppliers} budgetCodes={form.docType === 'TO_TRINH' ? meta.budgetCodes || [] : []}
          sources={sources} source={source} linked={linked} onSource={inherit} onDocType={changeType}
        />
        <DocumentPreviewHub
          docType={form.docType} entries={entries} linked={linked} limits={meta.limits}
          onAdd={addFiles}
          onReplace={(id, file) => setEntries((list) => list.map((x) => (x.id === id ? { ...x, file } : x)))}
          onRemove={(id) => setEntries((list) => list.filter((x) => x.id !== id))}
          onKind={(id, kind) => setEntries((list) => list.map((x) => (x.id === id ? { ...x, kind } : x)))}
          missingReason={missingReason} onMissingReason={setMissingReason}
        />
      </div>
      <AutoRoutingPreviewBar route={route} error={routeError} steps={steps} meta={meta} />
      <SubmissionFooterBar
        userName={userName} problems={problems} busy={busy} saved={saved}
        onCancel={() => navigate('/review')}
        onSaveDraft={() => { localStorage.setItem(draftKey, JSON.stringify(form)); setSaved(true); }}
      />
    </form>
  );
}
