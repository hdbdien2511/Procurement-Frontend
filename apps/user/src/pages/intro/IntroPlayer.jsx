import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../../icons';
import { Modal } from '../../ui';
import ProcurementArt, { Box } from '../ProcurementArt';
import { SCENES } from './scenes';
import './intro.css';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const LINES = SCENES.flatMap((s, scene) => s.lines.map((text) => ({ scene, text })));
// Không có giọng đọc thì phụ đề tự chạy: khoảng 14 ký tự mỗi giây.
const readingMs = (text) => Math.max(2800, text.length * 70);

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

function SceneArt({ icon }) {
  return (
    <div className="intro-art" aria-hidden="true">
      <svg viewBox="-150 -130 300 220">
        <Box x={0} y={0} z={0} w={170} d={170} h={18} />
        <Box x={0} y={0} z={18} w={124} d={124} h={16} tone="blue" />
        <Box x={0} y={0} z={34} w={78} d={78} h={12} tone="metal" />
      </svg>
      <span className="intro-badge float"><Icon name={icon} size={48} /></span>
    </div>
  );
}

export default function IntroPlayer({ onClose }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [voiceName, setVoiceName] = useState('');
  const voices = useVietnameseVoices();
  const voice = voices.find((v) => v.name === voiceName) || voices[0];
  const line = LINES[index];
  const scene = SCENES[line.scene];
  const done = index === LINES.length - 1 && !playing;

  const next = useCallback(() => {
    if (index < LINES.length - 1) setIndex(index + 1);
    else setPlaying(false);
  }, [index]);

  useEffect(() => {
    if (!playing) return undefined;
    if (!voice || muted) {
      const timer = setTimeout(next, readingMs(line.text));
      return () => clearTimeout(timer);
    }
    let live = true;
    let fallback;
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = voice;
    u.lang = voice.lang;
    u.onend = () => { if (live) next(); };
    // Giọng trực tuyến có thể lỗi khi mất mạng: vẫn chạy tiếp bằng phụ đề.
    u.onerror = () => { if (live) fallback = setTimeout(next, readingMs(line.text)); };
    synth.cancel();
    synth.speak(u);
    return () => {
      live = false;
      clearTimeout(fallback);
      synth.cancel();
    };
  }, [playing, muted, voice, line.text, next]);

  const goScene = (n) => {
    setIndex(LINES.findIndex((l) => l.scene === n));
    setPlaying(true);
  };
  const toggle = () => {
    if (done) goScene(0);
    else setPlaying(!playing);
  };

  return (
    <Modal title="Giới thiệu hệ thống" wide onClose={onClose}>
      <div className="intro">
        <div className={`intro-stage ${playing ? '' : 'paused'}`} key={line.scene}>
          <div className="intro-copy">
            <span className="intro-count">{line.scene + 1}/{SCENES.length}</span>
            <h2>{scene.title}</h2>
            <ul>{scene.points.map((p) => <li key={p}><Icon name="check" size={16} />{p}</li>)}</ul>
          </div>
          {line.scene === 0 ? <ProcurementArt /> : <SceneArt icon={scene.icon} />}
        </div>
        <p className="intro-caption" lang="vi">{line.text}</p>
        <div className="intro-progress">
          {SCENES.map((s, n) => (
            <button type="button" key={s.title} className={n <= line.scene ? 'on' : ''} onClick={() => goScene(n)} aria-label={s.title} title={s.title} />
          ))}
        </div>
        <div className="intro-controls">
          <button type="button" onClick={toggle}>{done ? 'Xem lại' : playing ? 'Tạm dừng' : 'Phát tiếp'}</button>
          <button type="button" className="outline" disabled={line.scene === 0} data-why="Đang ở cảnh đầu tiên." onClick={() => goScene(line.scene - 1)}>Cảnh trước</button>
          <button type="button" className="outline" disabled={line.scene === SCENES.length - 1} data-why="Đang ở cảnh cuối." onClick={() => goScene(line.scene + 1)}>Cảnh sau</button>
          {voice && <button type="button" className="outline" aria-pressed={muted} onClick={() => setMuted(!muted)}>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</button>}
          {voices.length > 1 && (
            <label>
              Giọng đọc
              <select value={voice.name} onChange={(e) => setVoiceName(e.target.value)}>
                {voices.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft | - Vietnamese.*$/g, '')}</option>)}
              </select>
            </label>
          )}
        </div>
        {!voice && <p className="intro-note" role="status">Trình duyệt này chưa có giọng đọc tiếng Việt nên chỉ chạy phụ đề. Mở bằng Microsoft Edge để nghe thuyết minh.</p>}
      </div>
    </Modal>
  );
}
