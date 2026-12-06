import { live, useLive } from '../app/session';
import { useI18n } from '../i18n';

/** The MIDI keyboard's state, or the button that connects it: in the top bar, beside the basement button. */
export function MidiStatus({ style }: { style?: React.CSSProperties }) {
  const { t } = useI18n();
  const { midi } = useLive();
  const warning = midi.status === 'unsupported' || midi.status === 'denied';
  return (
    <span className={`ws-midi f-midi-barra${warning ? ' aviso' : ''}`} role={warning ? 'alert' : 'status'} style={style}>
      {midi.status === 'unsupported' && t('midi.unsupported')}
      {midi.status === 'denied' && t('midi.denied')}
      {midi.status === 'requesting' && t('midi.requesting')}
      {midi.status === 'ready' && (midi.devices.length > 0 ? t('midi.connected', { devices: midi.devices.join(', ') }) : t('midi.noDevices'))}
      {midi.status === 'idle' && (
        <button type="button" className="ws-btn mini" onClick={() => void live.connectMidi()}>
          {t('midi.connect')}
        </button>
      )}
    </span>
  );
}
