import { useEffect, useState } from 'react';
import { useI18n, type Lang } from '../i18n';
import { MidiStatus } from '../components/MidiStatus';
import { ChordsScreen } from '../screens/ChordsScreen';
import { SongsScreen } from '../screens/SongsScreen';
import { SettingsButton } from './SettingsButton';
import { CreditsButton, LightHome } from './LightHome';
import { startSession } from './session';

/**
 * The app is the light mode (author's decision, 2026-12-05): with only two stations the 3D stair has
 * little to walk through, and without it the app loads at once and works offline from the first visit.
 * The 3D basement stays in `src/basement/` for when there are more stations.
 */
export function App() {
  useEffect(() => startSession(), []);
  return <LightMode />;
}

type Screen = 'home' | 'chords' | 'songs';

/**
 * A still picture of the basement with the two stations as buttons, and the two work screens. The
 * screens link to each other from their wedges; the name in the header goes back to the picture.
 */
function LightMode() {
  const { t, lang, setLang } = useI18n();
  const [screen, setScreen] = useState<Screen>('home');

  return (
    <div className="marco">
      <header className="marco-cabecera">
        <h1 className="marco-marca">
          <button type="button" className="marco-inicio" title={t('nav.home')} aria-current={screen === 'home' ? 'page' : undefined} onClick={() => setScreen('home')}>
            {t('app.title')}
          </button>
        </h1>
        <MidiStatus style={{ marginLeft: 'auto' }} />
        <label className="ws-campo pequeno">
          <span className="solo-lectores">{t('bar.language')}</span>
          <select value={lang} onChange={(event) => setLang(event.target.value as Lang)}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
        <SettingsButton />
        <CreditsButton />
      </header>
      <main className="marco-cuerpo" id="pantalla" aria-label={t(screen === 'chords' ? 'nav.chords' : screen === 'songs' ? 'nav.songs' : 'nav.home')}>
        {/* A new wrapper on every screen change, so each screen fades in (styles: .pantalla). */}
        <div key={screen} className="pantalla">
          {screen === 'home' && <LightHome onOpen={setScreen} />}
          {screen === 'chords' && <ChordsScreen onOpenSongs={() => setScreen('songs')} />}
          {screen === 'songs' && <SongsScreen onOpenInChords={() => setScreen('chords')} />}
        </div>
      </main>
    </div>
  );
}
