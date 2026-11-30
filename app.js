import { startScene } from "./scene.js";
import { createDumplings } from "./models.js";
import { initPinArt } from "./pin-visual.js";
import { nextPhrase } from "./phrases.js";
import { playNote } from "./sound.js";
import { monitorFrameRate } from "./refresh.js";

const scene = document.querySelector("#scene");
const dumplings = createDumplings(document.querySelector("#models"));
const checkFrame = monitorFrameRate();

document.querySelector("#refresh").addEventListener("click", () => location.reload());
startScene({
  scene,
  pin: document.querySelector("#pin"),
  itemsLayer: document.querySelector("#items"),
  drawPin: initPinArt(document.querySelector("#pin-art")),
  nextPhrase,
  playNote,
  makeDumpling: dumplings.makeDumpling,
  onFrame(timestamp) {
    dumplings.render();
    checkFrame(timestamp);
  },
});
