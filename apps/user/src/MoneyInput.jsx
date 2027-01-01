import { useState } from 'react';
import { parseAmount, showAmount } from './amount';

// Ô số tiền: đang gõ thì giữ nguyên chữ người dùng gõ, rời ô mới chấm phân cách.
// Chữ chưa đọc được thì trả về '' để các nút lưu, gửi bị khóa, không giữ số cũ.
export default function MoneyInput({ value, decimals = 0, onChange, readOnly, ...rest }) {
  // sent: giá trị đã báo ra ngoài, để bỏ chữ đang gõ khi giá trị bị đổi từ nơi khác.
  const [draft, setDraft] = useState(null);
  const [focused, setFocused] = useState(false);
  const raw = String(value ?? '');
  const live = draft && draft.sent === raw ? draft.text : null;
  const bad = live !== null && parseAmount(live, decimals) === null;
  return (
    <>
      <input
        {...rest}
        inputMode={decimals ? 'decimal' : 'numeric'}
        className="money"
        readOnly={readOnly}
        aria-invalid={bad && !focused}
        value={live ?? showAmount(raw)}
        onFocus={(e) => {
          setFocused(true);
          if (readOnly || live !== null) return;
          const el = e.target;
          const before = el.value;
          // Bỏ dấu phân cách ngay trên ô và giữ vùng đang chọn, để Tab rồi gõ đè hay bấm vào giữa số đều đúng.
          // Đợi một nhịp: trình duyệt hoặc tiện ích có thể chọn/điền ngay trong lúc ô nhận focus.
          setTimeout(() => {
            if (el.value !== before || document.activeElement !== el) return;
            const text = raw.replace('.', ',');
            const moved = (at) => before.slice(0, at).replace(/\./g, '').length;
            const [from, to] = [moved(el.selectionStart), moved(el.selectionEnd)];
            el.value = text;
            el.setSelectionRange(from, to);
            setDraft({ text, sent: raw });
          });
        }}
        onChange={(e) => {
          const text = e.target.value;
          if (!/^[\d.,\s]*$/.test(text)) return;
          const sent = parseAmount(text, decimals) ?? '';
          setDraft({ text, sent });
          onChange(sent);
        }}
        onBlur={() => {
          setFocused(false);
          if (!bad) setDraft(null);
        }}
      />
      {bad && !focused && <small className="neg">Số tiền không đúng định dạng.</small>}
    </>
  );
}
