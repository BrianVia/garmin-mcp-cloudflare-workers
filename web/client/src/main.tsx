import { render } from "preact";
import { App } from "./App";
import "./style.css";
import "./wall/wall.css";

render(<App />, document.getElementById("app")!);
