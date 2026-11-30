// MIDI pitches. Variations on an A minor ninth motif unfold with the taps.
const score = [
  [64, 67, 71, 69,  64, 62, 60, 59], [60, 64, 67, 69,  71, 67, 64, 62],
  [64, 67, 71, 74,  72, 69, 67, 64], [62, 65, 69, 67,  64, 60, 59, 57],
  [60, 64, 69, 71,  72, 71, 67, 64], [62, 67, 69, 74,  71, 69, 67, 62],
  [64, 67, 71, 76,  74, 72, 69, 67], [64, 62, 60, 64,  59, 60, 57, 57],
].flat();
const sixteenth = 60 / 82 / 4;

let audio, keysBus, noteIndex = 0;
let beatEnabled = null, beatState = "off", rollLevel = 0, rollRate = 1, idleRollTimer;
export const beatPlayback = new EventTarget();

function reportBeat(state) {
  if (beatState === state) return;
  beatState = state;
  beatPlayback.dispatchEvent(new CustomEvent("change", { detail: state }));
}

// The supplied 82 BPM, eight-bar recording has a low mastering level.
const roller = { file: "rolling-wood.wav" };
const beat = { file: "jiaozi-clock-82bpm.wav" };
const beatGain = 5;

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
  updateLevel(beat, playing ? beatGain : 0, .18, .07);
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

function createKeysBus() {
  const bus = audio.createDynamicsCompressor();
  bus.threshold.value = -17;
  bus.ratio.value = 3;
  bus.connect(audio.destination);
  // One quiet, dark repeat leaves the next tap and the drum transients clear.
  const delay = audio.createDelay(1);
  delay.delayTime.value = sixteenth;
  const tone = audio.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1800;
  const wet = audio.createGain();
  wet.gain.value = .16;
  bus.connect(delay).connect(tone).connect(wet).connect(audio.destination);
  return bus;
}

export function playNote() {
  activateAudio();
  if (!audio || document.hidden) return;
  keysBus ??= createKeysBus();
  const index = noteIndex;
  noteIndex = (index + 1) % score.length;
  const hz = 440 * 2 ** ((score[index] - 69) / 12);
  const now = audio.currentTime;
  const duration = (index % 8 === 7 ? 4 : 2.5) * sixteenth;
  const voice = audio.createOscillator();
  const modulator = audio.createOscillator();
  const depth = audio.createGain();
  const envelope = audio.createGain();

  // The FM attack supplies the bright tine. The body settles into a warm sine.
  voice.frequency.value = hz;
  modulator.frequency.value = 2 * hz;
  depth.gain.setValueAtTime(hz * 1.7, now);
  depth.gain.exponentialRampToValueAtTime(hz * .12, now + .15);
  modulator.connect(depth).connect(voice.frequency);
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(index % 4 === 0 ? .18 : .15, now + .012);
  envelope.gain.exponentialRampToValueAtTime(.065, now + .11);
  envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
  voice.connect(envelope).connect(keysBus);
  voice.onended = () => {
    voice.disconnect(); modulator.disconnect(); depth.disconnect(); envelope.disconnect();
  };
  modulator.start(now);
  voice.start(now);
  modulator.stop(now + duration);
  voice.stop(now + duration);
}
