import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Screen from './Screen';
import { SCENES } from './scenes';
import './intro.css';

const MUTE_KEY = 'eproc.introMuted';
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const LINES = SCENES.flatMap((s, scene) => s.lines.map((text, step) => ({ scene, step, text })));
// Phát không tiếng thì phụ đề tự chạy: khoảng 14 ký tự mỗi giây, cả phim khoảng 4 phút.
const readingMs = (text) => Math.max(2800, text.length * 70);
const TOTAL_MS = LINES.reduce((sum, l) => sum + readingMs(l.text), 0);
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function useVietnameseVoices() {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!synth) return undefined;
    // Giọng "Natural"/"Online" (Edge) nghe tự nhiên hơn nên xếp trước.
    const rank = (v) => (/natural|online/i.test(v.name) ? 0 : 2) + (/hoaimy/i.test(v.name) ? 0 : 1);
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
  const [playing, setPlaying] = useState(true);
  // Thuyết minh bật sẵn; người xem tắt thì nhớ cho lần sau.
  const [sound, setSound] = useState(() => localStorage.getItem(MUTE_KEY) !== '1');
  // Trình duyệt chỉ cho phát tiếng sau khi người xem bấm chuột hoặc gõ phím trên trang.
  const [blocked, setBlocked] = useState(() => navigator.userActivation?.hasBeenActive === false);
  const [voiceName, setVoiceName] = useState('');
  const voices = useVietnameseVoices();
  const voice = voices.find((v) => v.name === voiceName) || voices[0];
  const box = useRef(null);
  const view = useRef(null);
  const scale = useScale(view);
  const line = LINES[index];
  const elapsed = LINES.slice(0, index).reduce((sum, l) => sum + readingMs(l.text), 0);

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

  const speaking = sound && !blocked && Boolean(voice);
  const switchSound = (on) => {
    setSound(on);
    setBlocked(false);
    localStorage.setItem(MUTE_KEY, on ? '0' : '1');
  };

  useEffect(() => {
    if (!playing) return undefined;
    if (!speaking) {
      const timer = setTimeout(next, readingMs(line.text));
      return () => clearTimeout(timer);
    }
    let live = true;
    const advance = () => {
      if (!live) return;
      live = false;
      next();
    };
    // Giọng trực tuyến đôi khi không báo đã đọc xong: quá giờ thì tự chuyển để phim không đứng.
    let guard = setTimeout(advance, readingMs(line.text) * 2 + 3000);
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = voice;
    u.lang = voice.lang;
    u.onend = advance;
    u.onerror = (e) => {
      if (!live) return;
      if (e.error === 'not-allowed') setBlocked(true);
      clearTimeout(guard);
      guard = setTimeout(advance, readingMs(line.text));
    };
    synth.cancel();
    synth.speak(u);
    return () => {
      live = false;
      clearTimeout(guard);
      synth.cancel();
    };
  }, [playing, speaking, voice, line.text, next]);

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
          <button type="button" className="tour-sound" onClick={() => switchSound(true)}>Bật thuyết minh</button>
        )}
      </div>
      <p className="tour-caption" lang="vi">{line.text}</p>
      <div className="tour-progress">
        {SCENES.map((s, n) => (
          <button type="button" key={s.title} className={n < line.scene ? 'done' : n === line.scene ? 'now' : ''} style={n === line.scene ? { '--p': `${((line.step + 1) / s.lines.length) * 100}%` } : undefined} onClick={() => goScene(n)} aria-label={s.title} title={s.title} />
        ))}
      </div>
      <div className="tour-controls">
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? 'Tạm dừng' : 'Phát tiếp'}</button>
        <button type="button" aria-pressed={speaking} disabled={!voice} data-why="Trình duyệt này chưa có giọng đọc tiếng Việt. Mở bằng Microsoft Edge để nghe thuyết minh." onClick={() => switchSound(!speaking)}>{speaking ? 'Tắt thuyết minh' : 'Bật thuyết minh'}</button>
        {voices.length > 1 && (
          <select value={voice.name} onChange={(e) => setVoiceName(e.target.value)} aria-label="Giọng đọc">
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft | - Vietnamese.*$/g, '')}</option>)}
          </select>
        )}
        <span className="tour-time">{clock(elapsed)} / {clock(TOTAL_MS)}</span>
        <button type="button" onClick={full}>Toàn màn hình</button>
      </div>
      {!voice && <p className="tour-hint">Trình duyệt này chưa có giọng đọc tiếng Việt nên chỉ chạy phụ đề. Mở bằng Microsoft Edge để nghe thuyết minh.</p>}
    </div>
  );
}
