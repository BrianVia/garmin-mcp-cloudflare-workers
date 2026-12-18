import { paint, type Traits } from "./bloom";

self.onmessage = ({ data }: MessageEvent<{ layers: OffscreenCanvas[]; profile: Traits }>) => {
  data.layers.forEach((canvas, i) => paint(canvas.getContext("2d")!, data.profile, false, i));
  self.postMessage("ready");
};
