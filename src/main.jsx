import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

// Keep the layout reset independent of the external font request.
const fonts = document.createElement("link");
fonts.rel = "stylesheet";
fonts.href = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Libre+Baskerville:wght@400;700&family=Inter:wght@400;500;600&family=Poppins:wght@600;700&display=swap";
document.head.appendChild(fonts);

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
