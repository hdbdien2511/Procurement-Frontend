import { lang, setLang } from './i18n';

export default function LangSwitch() {
  const next = lang === 'en' ? 'vi' : 'en';
  const label = lang === 'en' ? 'Chuyển sang Tiếng Việt' : 'Switch to English';
  return (
    <button type="button" className="lang-switch" onClick={() => setLang(next)} aria-label={label} title={label}>
      <span className={lang === 'vi' ? 'on' : ''}>VI</span><span className={lang === 'en' ? 'on' : ''}>EN</span>
    </button>
  );
}
