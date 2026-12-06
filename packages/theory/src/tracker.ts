/**
 * Tracks which notes count as "sounding" for detection (spec §3.1), including the sustain pedal.
 * The pedal only counts when enabled (the "Pedal" button), and it is off by default.
 */
export class NoteTracker {
  private held = new Set<number>();
  private sustained = new Set<number>();
  private pedalDown = false;
  private pedalEnabled = false;

  noteOn(note: number): void {
    this.held.add(note);
    this.sustained.delete(note);
  }

  noteOff(note: number): void {
    if (!this.held.delete(note)) return;
    if (this.pedalEnabled && this.pedalDown) this.sustained.add(note);
  }

  setPedal(down: boolean): void {
    this.pedalDown = down;
    if (!down) this.sustained.clear();
  }

  setPedalEnabled(enabled: boolean): void {
    this.pedalEnabled = enabled;
    if (!enabled) this.sustained.clear();
  }

  get isPedalEnabled(): boolean {
    return this.pedalEnabled;
  }

  /** MIDI numbers that count for detection, low to high. */
  notes(): number[] {
    return [...new Set([...this.held, ...this.sustained])].sort((a, b) => a - b);
  }

  reset(): void {
    this.held.clear();
    this.sustained.clear();
    this.pedalDown = false;
  }

  /**
   * Feeds a raw MIDI message (as delivered by Web MIDI). Returns true when the sounding notes may have changed.
   * A note-on with velocity 0 is a note-off; CC64 >= 64 is pedal down.
   */
  handleMessage(data: ArrayLike<number>): boolean {
    const status = data[0] & 0xf0;
    if (status === 0x90 && data[2] > 0) this.noteOn(data[1]);
    else if (status === 0x80 || status === 0x90) this.noteOff(data[1]);
    else if (status === 0xb0 && data[1] === 64) this.setPedal(data[2] >= 64);
    else return false;
    return true;
  }
}
