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
let beatEnabled = null, beatState = "off", rollLevel = 0, rollRate = 1, idleRollTimer;
export const beatPlayback = new EventTarget();

function reportBeat(state) {
  if (beatState === state) return;
  beatState = state;
  beatPlayback.dispatchEvent(new CustomEvent("change", { detail: state }));
}

// The roller is cut from the supplied field recording. The beat is an original
// eight-bar loop at 80 BPM, with a soft drum, brushed shaker and muted bass.
const roller = { file: "rolling-wood.wav" };
const beat = { file: "table-beat.mp3" };

async function fetchClip(clip) {
  const url = new URL("./assets/audio/" + clip.file, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not fetch " + clip.file);
  return response.arrayBuffer();
}

// Fetch the short stroke while the scene loads so the first roll can sound promptly.
roller.bytes = fetchClip(roller).catch(() => null);

function loadClip(clip) {
  if (clip.buffer || clip.loading) return;
  clip.loading = (async () => {
    const bytes = (await clip.bytes) || await fetchClip(clip);
    clip.buffer = await audio.decodeAudioData(bytes);
    if (!document.hidden) updateMix();
  })().catch(() => {
    if (clip === beat && beatEnabled && !document.hidden) reportBeat("error");
  }).finally(() => { clip.bytes = null; clip.loading = null; });
}

function updateLevel(clip, level, attack, release, rate = 1) {
  if (!clip.buffer || !audio) return;
  if (level === 0 && (!clip.source || clip.stopTimer)) return;
  if (!clip.source) {
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = clip.buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.playbackRate.value = rate;
    source.connect(gain).connect(audio.destination);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    clip.source = source;
    clip.gain = gain;
    source.start();
  }
  clearTimeout(clip.stopTimer);
  clip.stopTimer = null;
  const time = audio.currentTime;
  clip.source.playbackRate.setTargetAtTime(rate, time, .055);
  clip.gain.gain.setTargetAtTime(level, time, level ? attack : release);
  if (level === 0) {
    clip.stopTimer = setTimeout(() => {
      clip.source.stop();
      clip.source = null;
      clip.stopTimer = null;
    }, release * 7000);
  }
}

function updateMix() {
  updateLevel(roller, rollLevel, .023, .052, rollRate);
  const playing = beatEnabled && audio.state === "running" && !document.hidden;
  updateLevel(beat, playing ? .39 : 0, .18, .07);
  if (!beatEnabled || document.hidden) reportBeat("off");
  else if (playing && beat.source) reportBeat("playing");
}

export function activateAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (document.hidden) return;
  beatEnabled ??= true;
  if (!Audio) { if (beatEnabled) reportBeat("error"); return; }
  if (!audio) {
    audio = new Audio();
    audio.addEventListener("statechange", () => {
      if (audio.state === "running") updateMix();
      else if (beatEnabled && !document.hidden) reportBeat("error");
    });
  }
  if (beatEnabled && beatState !== "playing") reportBeat("loading");
  if (audio.state !== "running") audio.resume().then(updateMix, () => {
    if (beatEnabled && !document.hidden) reportBeat("error");
  });
  loadClip(roller);
  if (beatEnabled) loadClip(beat);
  updateMix();
}

export function toggleBeat() {
  beatEnabled = beatState !== "playing" && beatState !== "loading";
  if (beatEnabled) activateAudio();
  else {
    reportBeat("off");
    updateLevel(beat, 0, .18, .07);
  }
}

export function setRollingSpeed(pixelsPerSecond) {
  clearTimeout(idleRollTimer);
  const speed = document.hidden ? 0 : Math.max(0, pixelsPerSecond);
  const amount = Math.min(1, speed / 900);
  rollLevel = speed > 0 ? .22 + amount * .36 : 0;
  rollRate = .84 + .28 * amount;
  updateLevel(roller, rollLevel, .023, .052, rollRate);
  // A captured pointer may be held stationary without releasing the pin.
  if (speed > 0) idleRollTimer = setTimeout(() => setRollingSpeed(0), 110);
}

document.addEventListener("visibilitychange", () => {
  if (!audio) return;
  if (document.hidden) {
    reportBeat("off");
    setRollingSpeed(0);
    for (const clip of [roller, beat]) {
      clearTimeout(clip.stopTimer);
      clip.stopTimer = null;
      if (clip.source) { clip.source.stop(); clip.source = null; }
    }
    audio.suspend().catch(() => {});
  } else {
    activateAudio();
  }
});

export function playNote() {
  activateAudio();
  if (!audio || document.hidden) return;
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
