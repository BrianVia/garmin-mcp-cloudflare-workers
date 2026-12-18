import { render } from "preact";
import { App } from "./App";
import "./style.css";

render(<App />, document.getElementById("app")!);

function pauseAnimation() {
  document.body.classList.toggle("hidden", document.hidden);
}
document.addEventListener("visibilitychange", pauseAnimation);
pauseAnimation();
