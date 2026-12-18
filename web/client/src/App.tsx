import { LocationProvider, Router, Route, useLocation } from "preact-iso";
import { Nav } from "./components/Nav";
import { Dashboard } from "./pages/Dashboard";
import { Sleep } from "./pages/Sleep";
import { Activities } from "./pages/Activities";
import { Training } from "./pages/Training";
import { Trends } from "./pages/Trends";
import { HeartRate } from "./pages/HeartRate";
import { StressBodyBattery } from "./pages/StressBodyBattery";

function Views() {
  const { path } = useLocation();
  return (
    <main class={path === "/" ? "overview" : "report glass"} key={path}>
      <Router>
        <Route path="/" component={Dashboard} />
        <Route path="/sleep" component={Sleep} />
        <Route path="/activities" component={Activities} />
        <Route path="/training" component={Training} />
        <Route path="/heart-rate" component={HeartRate} />
        <Route path="/stress" component={StressBodyBattery} />
        <Route path="/trends" component={Trends} />
      </Router>
    </main>
  );
}

export function App() {
  return (
    <LocationProvider>
      <div class="landscape" />
      <div class="app">
        <Nav />
        <Views />
      </div>
    </LocationProvider>
  );
}
