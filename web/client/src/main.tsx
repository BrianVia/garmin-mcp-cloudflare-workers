import { render } from "preact";
import { App } from "./App";
import "./style.css";
import "./brief.css";

document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("paused", document.hidden));

render(<App />, document.getElementById("app")!);
