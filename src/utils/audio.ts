
class GameAudio {
  private context: AudioContext | null = null;
  public enabled: boolean = true;

  private init() {
    if (!this.context) {
      this.context = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  private playTone(freq: number, type: OscillatorType, duration: number, volume: number = 0.1, startTime: number = 0, fadeOut: boolean = true) {
    if (!this.enabled) return;
    this.init();
    if (!this.context) return;

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.context.currentTime + startTime);

    gain.gain.setValueAtTime(0, this.context.currentTime + startTime);
    gain.gain.linearRampToValueAtTime(volume, this.context.currentTime + startTime + 0.01);
    
    if (fadeOut) {
      gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + startTime + duration);
    }

    osc.connect(gain);
    gain.connect(this.context.destination);

    osc.start(this.context.currentTime + startTime);
    osc.stop(this.context.currentTime + startTime + duration);
  }

  playWordFound() {
    // Playful Bouncy "Pop"
    // Multiple fast-decaying notes for a "glittery" pop
    const pops = [523.25, 659.25, 783.99, 1046.50];
    pops.forEach((freq, i) => {
      this.playTone(freq, 'triangle', 0.1, 0.1, i * 0.03);
    });
    // Add a cheeky little slide at the end
    this.playTone(1046.50, 'sine', 0.2, 0.05, 0.12);
  }

  playHintRevealed() {
    // "Magic Wand" Sprinkle
    // Rapid descending then ascending high notes
    const magicFreqs = [1567.98, 1318.51, 1046.50, 1318.51, 1567.98, 2093.00]; // G6, E6, C6, E6, G6, C7
    magicFreqs.forEach((freq, i) => {
      this.playTone(freq, 'sine', 0.3, 0.04, i * 0.04);
    });
  }

  playLevelComplete() {
    // Cheerful "Kid-Friendly" Fanfare
    // Rhythmic and bouncy
    const melody = [
      { f: 523.25, d: 0.15, t: 0, type: 'triangle' as OscillatorType },    // C5
      { f: 523.25, d: 0.15, t: 0.2, type: 'triangle' as OscillatorType },   // C5
      { f: 523.25, d: 0.15, t: 0.4, type: 'triangle' as OscillatorType },   // C5
      { f: 659.25, d: 0.15, t: 0.6, type: 'triangle' as OscillatorType },   // E5
      { f: 523.25, d: 0.15, t: 0.75, type: 'triangle' as OscillatorType },  // C5
      { f: 783.99, d: 0.3, t: 0.9, type: 'triangle' as OscillatorType },   // G5 (Longer)
      { f: 1046.50, d: 0.6, t: 1.25, type: 'sine' as OscillatorType }        // C6 (Triumphant!)
    ];

    melody.forEach((note) => {
      this.playTone(note.f, note.type, note.d, 0.1, note.t);
      // Add a happy sub-harmonic for a "plump" sound
      if (note.t > 0.8) {
        this.playTone(note.f / 2, 'sine', note.d, 0.05, note.t);
      }
    });

    // Randomized "Joyful Bubbles" after the melody
    for (let i = 0; i < 12; i++) {
        this.playTone(800 + Math.random() * 1200, 'sine', 0.2, 0.03, 1.3 + (i * 0.08));
    }
  }
}

export const audioManager = new GameAudio();

