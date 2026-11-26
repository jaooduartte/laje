import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { AwsErrorBoundary } from "./components/observability/AwsErrorBoundary.tsx";
import { isAwsBackendEnabled } from "./config/environment.ts";
import { installAwsErrorMonitoring } from "./lib/observability.ts";
import "./index.css";
import "./mobile-layout-fixes.css";

// Inicia o React no elemento raiz do DOM e renderiza o componente principal da aplicação. Se a integração com o backend AWS estiver habilitada, envolve o componente App em um AwsErrorBoundary para capturar erros relacionados à AWS.
installAwsErrorMonitoring();
createRoot(document.getElementById("root")!).render(
  isAwsBackendEnabled() ? (
    <AwsErrorBoundary>
      <App />
    </AwsErrorBoundary>
  ) : (
    <App />
  ),
);
