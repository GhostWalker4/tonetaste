/**
 * Web MIDI input. Works in Chrome and Edge; Firefox asks for permission; Safari has no Web MIDI
 * at all, so the app must say so and offer the computer keyboard (docs/brief-fable.md, risks).
 */

export type MidiStatus =
  /** The browser has no Web MIDI (Safari). */
  | 'unsupported'
  /** Supported, not asked yet. */
  | 'idle'
  | 'requesting'
  /** The user or the browser refused access. */
  | 'denied'
  /** Access granted; `devices` may still be empty. */
  | 'ready';

export interface MidiState {
  status: MidiStatus;
  /** Names of the connected input devices. */
  devices: string[];
}

export type MidiMessageHandler = (data: Uint8Array, timeStamp: number) => void;

export const isMidiSupported = (): boolean => typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;

export class MidiInput {
  private access: MIDIAccess | null = null;
  private state: MidiState = { status: isMidiSupported() ? 'idle' : 'unsupported', devices: [] };

  constructor(
    private onMessage: MidiMessageHandler,
    private onState: (state: MidiState) => void,
  ) {}

  getState(): MidiState {
    return this.state;
  }

  private setState(state: MidiState) {
    this.state = state;
    this.onState(state);
  }

  /** Connects without a prompt when the permission was already granted on an earlier visit. */
  async connectIfAllowed(): Promise<void> {
    if (this.state.status !== 'idle' || !navigator.permissions) return;
    try {
      const permission = await navigator.permissions.query({ name: 'midi' as PermissionName });
      if (permission.state === 'granted') await this.connect();
    } catch {
      // The browser does not know the "midi" permission: wait for the user to press the button.
    }
  }

  /** Asks for MIDI access. May show the browser's permission prompt. */
  async connect(): Promise<void> {
    if (this.state.status === 'unsupported' || this.state.status === 'requesting' || this.access) return;
    this.setState({ status: 'requesting', devices: [] });
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch {
      this.setState({ status: 'denied', devices: [] });
      return;
    }
    this.access.onstatechange = () => this.refresh();
    this.refresh();
  }

  /** (Re)attaches the listener to every connected input and publishes their names. */
  private refresh() {
    if (!this.access) return;
    const devices: string[] = [];
    for (const input of this.access.inputs.values()) {
      if (input.state !== 'connected') continue;
      devices.push(input.name ?? 'MIDI');
      input.onmidimessage = (event) => {
        if (event.data) this.onMessage(event.data, event.timeStamp);
      };
    }
    this.setState({ status: 'ready', devices });
  }

  dispose() {
    if (!this.access) return;
    this.access.onstatechange = null;
    for (const input of this.access.inputs.values()) input.onmidimessage = null;
    this.access = null;
  }
}
