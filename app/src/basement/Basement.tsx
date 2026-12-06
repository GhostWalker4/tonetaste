import { useEffect, useRef } from 'react';
import { live } from '../app/session';
import { useI18n } from '../i18n';
import { MidiStatus } from '../components/MidiStatus';
import { ChordsScreen } from '../screens/ChordsScreen';
import { SongsScreen } from '../screens/SongsScreen';
import '../styles/basement.css';
import { Hud } from './Hud';
import { closeWorkspace, openWorkspace, useUi } from './nav';
import { Scene } from './Scene';

/**
 * The 3D basement with everything on top of it. The 3D is the stage, not the obstacle: once a work
 * screen is open it takes the whole window and the scene stops rendering behind it.
 */
export default function Basement({ onLightMode }: { onLightMode(): void }) {
  const { t } = useI18n();
  const ui = useUi();
  const host = useRef<HTMLDivElement>(null);
  const inWorkspace = ui.workspace !== null;

  // The letter keys only play the piano inside a work screen; on the stair they must stay quiet.
  // The hum of the room leaves with the room.
  useEffect(() => {
    live.pcKeyboardActive = inWorkspace;
    return () => {
      live.pcKeyboardActive = true;
    };
  }, [inWorkspace]);

  return (
    <div className="sotano">
      <div ref={host} style={{ position: 'absolute', inset: 0 }}>
        <Scene paused={inWorkspace} />
      </div>
      <Hud canvasHost={host} onLightMode={onLightMode} />
      {ui.workspace && (
        <div className="trabajo">
          <div className="marco">
            <header className="marco-cabecera">
              <h1 className="marco-marca">{t(ui.workspace === 'chords' ? 'nav.chords' : 'nav.songs')}</h1>
              <MidiStatus style={{ marginLeft: 'auto' }} />
              <button type="button" className="ws-btn mini" onClick={closeWorkspace}>
                {t('work.back')} <kbd>Esc</kbd>
              </button>
            </header>
            <main className="marco-cuerpo">
              {ui.workspace === 'chords' ? <ChordsScreen onOpenSongs={() => openWorkspace('songs')} /> : <SongsScreen onOpenInChords={() => openWorkspace('chords')} />}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
