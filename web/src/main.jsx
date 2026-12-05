import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/standalone-ui.css";
import "./top-menu/top-menu.css";
import "./agent-run/agent-run.css";
import "./agent-run/ping-spinner.css";
import "./evidence/evidence.css";
import "./diagram-kit/diagram-kit.css";
import "./components/VerifyMark.css";
import "./components/JsonPane.css";
import "./app.css";

createRoot(document.getElementById("root")).render(<App />);
