import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Screen from './Screen';
import { SCENES } from './scenes';
import './intro.css';

const SPEED_KEY = 'eproc.introSpeed';
const SPEEDS = [1, 1.15, 1.3, 1.5];
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const IS_EDGE = /Edg\//.test(ua);
const CAN_OPEN_EDGE = !IS_EDGE && /Windows/.test(ua);
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const LINES = SCENES.flatMap((s, scene) => s.lines.map((text, step) => ({ scene, step, text })));
// Phát không tiếng thì phụ đề tự chạy: khoảng 14 ký tự mỗi giây ở tốc độ 1x.
const readingMs = (text) => Math.max(2800, text.length * 70);
const TOTAL_MS = LINES.reduce((sum, l) => sum + readingMs(l.text), 0);
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function useVietnameseVoices() {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!synth) return undefined;
    // Chỉ dùng giọng tiếng Việt bản ngữ, ưu tiên giọng nam: Nam Minh (Edge), rồi An (cài sẵn trên Windows).
    const rank = (v) => (/Nam\s?Minh/i.test(v.name) ? 0 : /\bAn\b/.test(v.name) ? 1 : 2);
    const load = () => setVoices(synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('vi')).sort((a, b) => rank(a) - rank(b)));
    load();
    synth.addEventListener('voiceschanged', load);
    return () => synth.removeEventListener('voiceschanged', load);
  }, []);
  return voices;
}

// Thu phóng khung 960×540 theo bề rộng thật của vùng phát.
function useScale(ref) {
  const [scale, setScale] = useState(0.7);
  useLayoutEffect(() => {
    const box = ref.current;
    const fit = () => setScale(box.clientWidth / 960);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref]);
  return scale;
}

export default function IntroPlayer() {
  const [index, setIndex] = useState(0);
  // Trình duyệt chỉ cho phát tiếng sau khi người xem thao tác trên trang. Chưa được phép thì đứng ở
  // khung đầu chờ bấm nút phát, để hình không chạy trước tiếng.
  const [playing, setPlaying] = useState(() => navigator.userActivation?.hasBeenActive !== false);
  const [started, setStarted] = useState(playing);
  if (playing && !started) setStarted(true);
  const [speed, setSpeed] = useState(() => (SPEEDS.includes(Number(localStorage.getItem(SPEED_KEY))) ? Number(localStorage.getItem(SPEED_KEY)) : 1.15));
  const [tick, setTick] = useState(0);
  const voices = useVietnameseVoices();
  const voice = voices[0];
  const box = useRef(null);
  const view = useRef(null);
  const scale = useScale(view);
  const line = LINES[index];
  const duration = readingMs(line.text) / speed;
  const elapsed = LINES.slice(0, index).reduce((sum, l) => sum + readingMs(l.text), 0) / speed + Math.min(tick, duration);

  // Giữ cảnh cũ thêm một nhịp để hai cảnh chuyển chồng mờ vào nhau. Đặt ngay lúc render để cảnh cũ không bị dựng lại.
  const [last, setLast] = useState(line);
  const [leaving, setLeaving] = useState(null);
  if (last !== line) {
    setLast(line);
    if (last.scene !== line.scene) setLeaving(last);
  }
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => setLeaving(null), 1100);
    return () => clearTimeout(timer);
  }, [leaving]);

  const next = useCallback(() => {
    if (index < LINES.length - 1) setIndex(index + 1);
    else setIndex(0);
  }, [index]);

  const speaking = Boolean(voice);
  // Đồng hồ chạy đều trong lúc một câu đang đọc.
  useEffect(() => {
    setTick(0);
    if (!playing) return undefined;
    const start = Date.now();
    const timer = setInterval(() => setTick(Date.now() - start), 250);
    return () => clearInterval(timer);
  }, [playing, index, speed, speaking]);

  useEffect(() => {
    if (!playing) return undefined;
    if (!speaking) {
      const timer = setTimeout(next, duration);
      return () => clearTimeout(timer);
    }
    let live = true;
    const advance = () => {
      if (!live) return;
      live = false;
      next();
    };
    // Giọng trực tuyến đôi khi không báo đã đọc xong: quá giờ thì tự chuyển để phim không đứng.
    let guard = setTimeout(advance, duration * 2 + 3000);
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = speed;
    u.onend = advance;
    u.onerror = (e) => {
      if (!live) return;
      clearTimeout(guard);
      if (e.error === 'not-allowed') {
        live = false;
        setPlaying(false);
        setStarted(false);
        setIndex(0);
        return;
      }
      guard = setTimeout(advance, duration);
    };
    synth.cancel();
    // Chromium có lúc bỏ mất câu nếu đọc ngay sau khi hủy câu trước.
    const start = setTimeout(() => synth.speak(u), 60);
    return () => {
      live = false;
      clearTimeout(start);
      clearTimeout(guard);
      synth.cancel();
    };
  }, [playing, speaking, voice, line.text, next, duration, speed]);

  const goScene = (n) => {
    setIndex(LINES.findIndex((l) => l.scene === n));
    setPlaying(true);
  };
  const full = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current.requestFullscreen?.();
  };

  return (
    <div className={`tour ${playing ? '' : started ? 'paused' : 'waiting'}`} ref={box}>
      <div className="tour-view" ref={view}>
        <div className="tour-scaler" aria-hidden="true" style={{ transform: `scale(${scale})` }}>
          {leaving && <div className="tour-layer out" key={leaving.scene}><Screen scene={SCENES[leaving.scene]} step={leaving.step} /></div>}
          <div className="tour-layer" key={line.scene}><Screen scene={SCENES[line.scene]} step={line.step} /></div>
        </div>
        <button type="button" className="tour-toggle" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Tạm dừng' : 'Phát tiếp'} title={playing ? 'Tạm dừng' : 'Phát tiếp'}>
          <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'} /></svg></span>
        </button>
      </div>
      <p className="tour-caption" lang="vi">{line.text}</p>
      <div className="tour-progress">
        {SCENES.map((s, n) => (
          <button type="button" key={s.title} className={n < line.scene ? 'done' : ''} onClick={() => goScene(n)} title={s.title} aria-current={n === line.scene ? 'step' : undefined}>
            <span>
              {n === line.scene && (
                <i
                  key={`${index}-${playing}-${speed}-${speaking}`}
                  style={{ '--from': `${(line.step / s.lines.length) * 100}%`, '--to': `${((line.step + 1) / s.lines.length) * 100}%`, '--d': `${duration}ms` }}
                />
              )}
            </span>
            {s.label}
          </button>
        ))}
      </div>
      <div className="tour-controls">
        <span className="tour-time">{clock(elapsed)} / {clock(TOTAL_MS / speed)}</span>
        <select value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); localStorage.setItem(SPEED_KEY, e.target.value); }} aria-label="Tốc độ phát">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
        <button type="button" onClick={full}>Toàn màn hình</button>
      </div>
      {!voice && (
        <p className="tour-hint">
          {IS_EDGE
            ? 'Microsoft Edge chưa tải được giọng đọc tiếng Việt trực tuyến. Kiểm tra kết nối Internet rồi tải lại trang.'
            : 'Trình duyệt này chưa có giọng đọc tiếng Việt nên chỉ chạy phụ đề. Mở bằng Microsoft Edge để nghe thuyết minh.'}
          {CAN_OPEN_EDGE && <a href={`microsoft-edge:${window.location.href}`}>Mở bằng Edge</a>}
        </p>
      )}
    </div>
  );
}
