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
    // Giọng nam trầm ấm của nhóm đa ngôn ngữ (Edge) đọc được tiếng Việt; dự phòng Nam Minh rồi giọng Việt khác.
    // Thêm ?giong=namminh vào địa chỉ để nghe so sánh với giọng Nam Minh.
    const plain = new URLSearchParams(window.location.search).get('giong') === 'namminh';
    const order = [/Andrew.*Multilingual/i, /Brian.*Multilingual/i, /Nam\s?Minh/i, /\bAn\b/];
    if (plain) order.unshift(order[2]);
    const rank = (v) => {
      const at = order.findIndex((re) => re.test(v.name));
      return at < 0 ? order.length : at;
    };
    const usable = (v) => v.lang.toLowerCase().startsWith('vi') || /(Andrew|Brian).*Multilingual/i.test(v.name);
    const load = () => setVoices(synth.getVoices().filter(usable).sort((a, b) => rank(a) - rank(b)));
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
  const [playing, setPlaying] = useState(true);
  // Trình duyệt chỉ cho phát tiếng sau khi người xem bấm chuột hoặc gõ phím trên trang.
  const [blocked, setBlocked] = useState(() => navigator.userActivation?.hasBeenActive === false);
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
    const timer = setTimeout(() => setLeaving(null), 900);
    return () => clearTimeout(timer);
  }, [leaving]);

  const next = useCallback(() => {
    if (index < LINES.length - 1) setIndex(index + 1);
    else setIndex(0);
  }, [index]);

  useEffect(() => {
    if (!blocked) return undefined;
    const allow = () => setBlocked(false);
    window.addEventListener('pointerup', allow);
    window.addEventListener('keydown', allow);
    return () => {
      window.removeEventListener('pointerup', allow);
      window.removeEventListener('keydown', allow);
    };
  }, [blocked]);

  const speaking = !blocked && Boolean(voice);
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
    u.lang = 'vi-VN';
    u.rate = speed;
    u.pitch = 0.92;
    u.onend = advance;
    u.onerror = (e) => {
      if (!live) return;
      if (e.error === 'not-allowed') setBlocked(true);
      clearTimeout(guard);
      guard = setTimeout(advance, duration);
    };
    synth.cancel();
    synth.speak(u);
    return () => {
      live = false;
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
    <div className={`tour ${playing ? '' : 'paused'}`} ref={box}>
      <div className="tour-view" ref={view} aria-hidden="true">
        <div className="tour-scaler" style={{ transform: `scale(${scale})` }}>
          {leaving && <div className="tour-layer out" key={leaving.scene}><Screen scene={SCENES[leaving.scene]} step={leaving.step} /></div>}
          <div className="tour-layer" key={line.scene}><Screen scene={SCENES[line.scene]} step={line.step} /></div>
        </div>
        {voice && !speaking && (
          <button type="button" className="tour-sound" onClick={() => setBlocked(false)}>Bật thuyết minh</button>
        )}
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
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? 'Tạm dừng' : 'Phát tiếp'}</button>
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
