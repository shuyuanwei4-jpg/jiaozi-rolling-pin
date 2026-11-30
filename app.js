import { startScene } from "./scene.js";
import { createDumplings } from "./models.js";
import { initPinArt } from "./pin-visual.js";
import { nextPhrase } from "./phrases.js";
import { activateAudio, playNote, setBeatEnabled, setRollingSpeed } from "./sound.js";
import { monitorFrameRate } from "./refresh.js";

const scene = document.querySelector("#scene");
const dumplings = createDumplings(document.querySelector("#models"));
const checkFrame = monitorFrameRate();
const beatButton = document.querySelector("#beat");

function beginSound(event) {
  if (event.target.closest("#refresh, #beat")) return;
  if (event.type === "keydown" && ![" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
  activateAudio();
}
scene.addEventListener("pointerdown", beginSound, { capture: true });
scene.addEventListener("click", beginSound, { capture: true });
scene.addEventListener("keydown", beginSound, { capture: true });
beatButton.addEventListener("click", () => {
  const enabled = beatButton.getAttribute("aria-pressed") !== "true";
  beatButton.setAttribute("aria-pressed", String(enabled));
  beatButton.title = enabled ? "关闭背景节拍" : "开启背景节拍";
  setBeatEnabled(enabled);
  if (enabled) activateAudio();
});

document.querySelector("#refresh").addEventListener("click", () => location.reload());
startScene({
  scene,
  pin: document.querySelector("#pin"),
  itemsLayer: document.querySelector("#items"),
  drawPin: initPinArt(document.querySelector("#pin-art")),
  nextPhrase,
  playNote,
  setRollingSpeed,
  makeDumpling: dumplings.makeDumpling,
  onFrame(timestamp) {
    dumplings.render();
    checkFrame(timestamp);
  },
});
