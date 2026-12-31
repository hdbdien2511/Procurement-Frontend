import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSubmit } from '../review';
import { Alerts, PageHead, Req } from '../ui';

const API = '/review/settings';
const DOC_TYPES = [['TO_TRINH', 'Tờ trình'], ['HOP_DONG', 'Hợp đồng'], ['PHU_LUC', 'Phụ lục hợp đồng']];
const vnDate = (d) => d.split('-').reverse().join('/');

const toForm = (d) => ({ slaDays: { ...d.slaDays }, remindAfterDays: d.remindAfterDays, holidays: [...d.holidays] });
const toBody = (f) => ({
  slaDays: Object.fromEntries(DOC_TYPES.map(([code]) => [code, Number(f.slaDays[code])])),
  remindAfterDays: Number(f.remindAfterDays),
  holidays: f.holidays,
});

export default function ReviewSettings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [date, setDate] = useState('');
  const [loadError, setLoadError] = useState('');
  const [msg, setMsg] = useState('');
  const { busy, error, submit } = useSubmit();

  const show = useCallback((d) => { setData(d); setForm(toForm(d)); }, []);
  useEffect(() => { api(API).then(show).catch((e) => setLoadError(e.message)); }, [show]);

  if (!form) {
    return (
      <>
        <PageHead title="Hạn xử lý và ngày nghỉ" note={loadError ? '' : 'Đang tải...'} />
        <Alerts error={loadError} />
      </>
    );
  }

  const change = (next) => { setForm(next); setMsg(''); };
  // Chỉ cảnh báo, vẫn cho lưu.
  const late = DOC_TYPES.filter(([code]) => Number(form.remindAfterDays) >= Number(form.slaDays[code]));

  const addDate = () => {
    if (!date) return;
    change({ ...form, holidays: [...new Set([...form.holidays, date])].sort() });
    setDate('');
  };

  const save = (e) => {
    e.preventDefault();
    setMsg('');
    void submit(async () => {
      show(await api(API, { method: 'PUT', body: toBody(form) }));
      setMsg('Đã lưu cấu hình.');
    });
  };

  const number = (value, onChange) => (
    <input required type="number" min={1} max={30} step={1} value={value} onChange={(e) => onChange(e.target.value)} />
  );

  return (
    <>
      <PageHead title="Hạn xử lý và ngày nghỉ" note="Mốc nhắc, ngày nghỉ của công ty và hạn dự phòng." />
      <Alerts error={error} msg={msg} />
      <form onSubmit={save}>
        <div className="card">
          <h3>Hạn dự phòng và mốc nhắc</h3>
          <p><small>Hạn của từng bước rà soát đặt tại Cấu hình, Luồng phê duyệt. Số ngày dưới đây chỉ dùng cho phần rà soát thêm ngoài luồng. Phiếu đang mở giữ nguyên hạn đã tính.</small></p>
          <div className="form-grid">
            {DOC_TYPES.map(([code, label]) => (
              <label key={code}><span>{label}<Req /></span>
                {number(form.slaDays[code], (v) => change({ ...form, slaDays: { ...form.slaDays, [code]: v } }))}
              </label>
            ))}
            <label><span>Nhắc sau số ngày làm việc<Req /></span>
              {number(form.remindAfterDays, (v) => change({ ...form, remindAfterDays: v }))}
              <small>Phiếu chờ đủ số ngày này thì gửi thông báo sắp quá hạn, một lần.</small>
            </label>
          </div>
          {late.length > 0 && (
            <div className="alert warn" role="alert">Mốc nhắc không sớm hơn hạn xử lý của một số loại hồ sơ, người rà soát có thể chỉ được nhắc khi sát hạn.</div>
          )}
        </div>

        <div className="card">
          <h3>Ngày nghỉ của công ty</h3>
          <p><small>Thứ Bảy, Chủ nhật đã được tính là ngày nghỉ.</small></p>
          <div className="form-grid">
            <label>Ngày nghỉ
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
          <button type="button" className="outline" disabled={!date} data-why="Chọn ngày trước khi thêm." onClick={addDate}>Thêm ngày nghỉ</button>
          {form.holidays.length === 0 && <p><small>Chưa có ngày nghỉ nào được thêm.</small></p>}
          {form.holidays.length > 0 && (
            <table>
              <tbody>
                {form.holidays.map((d) => (
                  <tr key={d}>
                    <td>{vnDate(d)}</td>
                    <td><button type="button" className="outline" onClick={() => change({ ...form, holidays: form.holidays.filter((x) => x !== d) })}>Bỏ</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.envHolidays.length > 0 && (
            <p><small>Ngày nghỉ cài sẵn trên máy chủ, không sửa được ở đây:</small> <small>{data.envHolidays.map(vnDate).join(', ')}</small></p>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" disabled={busy} data-why="Đang lưu, vui lòng chờ.">Lưu cấu hình</button>
        </div>
      </form>
    </>
  );
}
