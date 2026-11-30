import { startScene } from "./scene.js";
import { createDumplings } from "./models.js";
import { initPinArt } from "./pin-visual.js";
import { nextPhrase } from "./phrases.js";
import { activateAudio, beatPlayback, playNote, toggleBeat, setRollingSpeed } from "./sound.js";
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
beatButton.addEventListener("click", toggleBeat);
beatPlayback.addEventListener("change", ({ detail: state }) => {
  beatButton.setAttribute("aria-pressed", String(state === "playing"));
  beatButton.setAttribute("aria-busy", String(state === "loading"));
  beatButton.title = {
    off: "开启背景音乐", loading: "正在加载音乐，点击取消",
    playing: "关闭背景音乐", error: "播放失败，点击重试",
  }[state];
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
