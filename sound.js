// Zero-based sixteenths. The recording puts kicks on 0/9 and knocks on 4/12.
// Most answers sit between drum hits. Step 10 doubles a light tick after the second kick.
const replySteps = [1, 3, 5, 7, 8, 10, 11, 13, 15];
const replyPitches = [
  [64, 64, 60, 64], [64, 67, 64, 60],
  [64, 64, 67, 64], [60, 64, 60, 57],
];
let audio, lastKeyAt = -Infinity, lastKey;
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
    clip.startedAt = audio.currentTime;
    source.start(clip.startedAt);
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
    cancelPendingKey();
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
    cancelPendingKey();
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

function cancelPendingKey() {
  if (lastKey && lastKeyAt > audio.currentTime) {
    lastKey.voice.stop();
    lastKey.modulator.stop();
  }
  lastKeyAt = -Infinity;
}

function nextReply(now) {
  if (!beatEnabled || !beat.source || beatState !== "playing") {
    // Keep the same voicing, played freely when there is no audible drum track.
    if (now - lastKeyAt < .19) return;
    const quarter = Math.floor(now / (60 / 82));
    const pitch = replyPitches[Math.floor(quarter / 4) % replyPitches.length][quarter % 4];
    return { at: now, pitch, peak: .072 };
  }
  const stepLength = beat.buffer.duration / (8 * 16);
  const bar = Math.floor((now - beat.startedAt) / (16 * stepLength));
  for (const measure of [bar, bar + 1]) {
    for (const step of replySteps) {
      // Match the recording's 10% swing on odd sixteenths, including across loop wraps.
      const tick = measure * 16 + step + (step % 2) * .10;
      const gridTime = beat.startedAt + tick * stepLength;
      if (gridTime < now - .025) continue;
      const at = Math.max(now, gridTime);
      // Merge rapid taps into one answer, leaving roughly one beat between notes.
      // Do not push a rejected tap into a later slot.
      if (at - lastKeyAt < stepLength * 3.5) return;
      const pitch = replyPitches[measure % replyPitches.length][Math.floor(step / 4)];
      return { at, pitch, peak: step === 8 ? .086 : .072 };
    }
  }
}

export function playNote() {
  activateAudio();
  if (!audio || document.hidden) return;
  const reply = nextReply(audio.currentTime);
  if (!reply) return;
  const { at, pitch, peak } = reply;
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const end = at + .20;
  const voice = audio.createOscillator();
  const modulator = audio.createOscillator();
  const depth = audio.createGain();
  const envelope = audio.createGain();

  // A mellow electric-piano tine with a quick release, before the next drum accent.
  voice.frequency.value = hz;
  modulator.frequency.value = 2 * hz;
  depth.gain.setValueAtTime(hz * .68, at);
  depth.gain.exponentialRampToValueAtTime(hz * .08, at + .09);
  modulator.connect(depth).connect(voice.frequency);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(peak, at + .016);
  envelope.gain.exponentialRampToValueAtTime(peak * .30, at + .088);
  envelope.gain.exponentialRampToValueAtTime(.0001, end);
  voice.connect(envelope).connect(audio.destination);
  lastKeyAt = at;
  lastKey = { voice, modulator };
  voice.onended = () => {
    if (lastKey?.voice === voice) lastKey = null;
    voice.disconnect(); modulator.disconnect(); depth.disconnect(); envelope.disconnect();
  };
  modulator.start(at);
  voice.start(at);
  modulator.stop(end);
  voice.stop(end);
}
