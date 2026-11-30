// Each gesture plucks one string. The player's taps supply the rhythm.
const pitches = [220, 261.626, 293.665, 349.228, 391.995, 440, 523.251, 587.33, 698.456, 783.991];
const score = [
  [2, 3, 4, 5, 4, 3, 2, 0], [2, 4, 5, 6, 5, 4, 3, 2],
  [3, 4, 5, 7, 6, 5, 4, 3], [2, 0, 1, 2, 4, 3, 2, 2],
  [4, 5, 6, 7, 5, 6, 7, 8], [7, 6, 5, 4, 5, 3, 4, 2],
  [5, 6, 7, 9, 8, 7, 6, 5], [7, 5, 4, 3, 4, 3, 2, 0],
  [2, 4, 5, 6, 7, 5, 6, 4], [3, 5, 4, 2, 3, 2, 1, 0],
  [2, 3, 4, 5, 7, 6, 5, 4], [3, 4, 2, 1, 0, 1, 2, 2],
].flat();

let audio, wave, noteIndex = 0;
export function playNote() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio ??= new Audio();
  if (audio.state === "suspended") audio.resume().catch(() => {});
  wave ??= audio.createPeriodicWave(
    new Float32Array(8), new Float32Array([0, 1, .48, .24, .15, .074, .042, .023]));
  const index = noteIndex;
  noteIndex = (index + 1) % score.length;
  const hz = pitches[score[index]], t = audio.currentTime;
  const ending = index % 8 === 7;
  const duration = ending ? 2.35 : 1.85;
  const string = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  string.setPeriodicWave(wave);
  string.frequency.setValueAtTime(hz * 1.006, t);
  string.frequency.exponentialRampToValueAtTime(hz, t + .075);
  if (ending && index % 16 === 7) {
    string.frequency.setValueAtTime(hz, t + .15);
    string.frequency.exponentialRampToValueAtTime(hz * 1.028, t + .37);
    string.frequency.exponentialRampToValueAtTime(hz, t + .66);
  }
  filter.type = "lowpass";
  filter.Q.value = .35;
  filter.frequency.setValueAtTime(5400, t);
  filter.frequency.exponentialRampToValueAtTime(1200, t + .65);
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(index % 8 === 0 ? .23 : .18, t + .014);
  gain.gain.exponentialRampToValueAtTime(.065, t + .18);
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
  string.connect(filter).connect(gain).connect(audio.destination);
  string.onended = () => { string.disconnect(); filter.disconnect(); gain.disconnect(); };
  string.start(t);
  string.stop(t + duration + .01);
}
