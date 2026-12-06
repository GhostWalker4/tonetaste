/**
 * The settings behind an icon by the credits (author, 2026-12-05, sketch docs/diseno/bocetos-ajustes):
 * the sound (piano by default, guitar, or what the lever on station 1 shows), the volume, the motion and
 * Don Tempo's guide.
 */
import { useI18n } from '../i18n';
import { usePopover } from './popover';
import { updateSettings, useSettings, type Settings, type SoundChoice } from './settings';

const SOUNDS: SoundChoice[] = ['piano', 'guitar', 'switch'];
const MOTIONS: Settings['motion'][] = ['system', 'reduced'];

export function SettingsButton() {
  const { t } = useI18n();
  const { open, setOpen, button, card } = usePopover();
  const settings = useSettings();
  return (
    <>
      <button
        ref={button}
        type="button"
        className="creditos-btn"
        aria-label={t('settings.title')}
        aria-expanded={open}
        aria-controls="ajustes"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
          <circle cx="15" cy="6" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="17" cy="18" r="2" />
        </svg>
        <span className="tip" aria-hidden="true">{t('settings.title')}</span>
      </button>
      {open && (
        <div ref={card} id="ajustes" className="creditos-pop ajustes-pop" role="dialog" aria-labelledby="ajustes-titulo">
          <button type="button" className="cerrar" aria-label={t('panel.close')} onClick={() => { setOpen(false); button.current?.focus(); }}>
            ×
          </button>
          <h2 id="ajustes-titulo">{t('settings.title')}</h2>

          <fieldset>
            <legend>{t('settings.sound')}</legend>
            <p className="ayuda">{t('settings.sound.help')}</p>
            {SOUNDS.map((sound) => (
              <label key={sound}>
                <input type="radio" name="ajuste-sonido" checked={settings.sound === sound} onChange={() => updateSettings({ sound })} />
                <span className="op">
                  {t(`settings.sound.${sound}`)}
                  {sound === 'piano' && <small>{t('settings.default')}</small>}
                </span>
                <span className="det">{t(`settings.sound.${sound}.detail`)}</span>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>{t('settings.volume')}</legend>
            <div className="ajuste-volumen">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={settings.volume}
                aria-label={t('settings.volume')}
                aria-valuetext={`${settings.volume} %`}
                onChange={(event) => updateSettings({ volume: Number(event.target.value) })}
              />
              <output>{settings.volume} %</output>
            </div>
          </fieldset>

          <fieldset>
            <legend>{t('settings.motion')}</legend>
            {MOTIONS.map((motion) => (
              <label key={motion}>
                <input type="radio" name="ajuste-movimiento" checked={settings.motion === motion} onChange={() => updateSettings({ motion })} />
                <span className="op">
                  {t(`settings.motion.${motion}`)}
                  {motion === 'system' && <small>{t('settings.default')}</small>}
                </span>
                <span className="det">{t(`settings.motion.${motion}.detail`)}</span>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>{t('settings.guide')}</legend>
            <label className="casilla">
              <input type="checkbox" checked={settings.guides} onChange={(event) => updateSettings({ guides: event.target.checked })} />
              <span className="op">{t('settings.guide.label')}</span>
              <span className="det">{t('settings.guide.detail')}</span>
            </label>
          </fieldset>
        </div>
      )}
    </>
  );
}
