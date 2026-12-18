import { render } from "preact";
import { App } from "./App";
import "./style.css";

render(<App />, document.getElementById("app")!);

document.addEventListener("visibilitychange", () => {
  for (const animation of document.getAnimations()) {
    if (document.hidden) animation.pause();
    else if (animation.playState === "paused") animation.play();
  }
});
