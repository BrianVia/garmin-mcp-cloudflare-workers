/// <reference types="vite/client" />
import { render } from "preact";
import { App } from "./App";
import "./style.css";

render(<App />, document.getElementById("app")!);

function pauseMotion() {
  document.documentElement.toggleAttribute("data-hidden", document.hidden);
}
document.addEventListener("visibilitychange", pauseMotion);
pauseMotion();
