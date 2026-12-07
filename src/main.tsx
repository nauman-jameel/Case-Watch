import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./lib/auth-context";
import { PatientsProvider } from "./lib/patients-context";
import { ProviderAuthProvider } from "./provider/auth";
import { ProviderStoreProvider } from "./provider/store";
import { IconSprite } from "./design/DesignStyles";
import "./design/search-panel.css";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <IconSprite />
    <BrowserRouter>
      <AuthProvider>
        <PatientsProvider>
          <ProviderAuthProvider>
            <ProviderStoreProvider>
              <App />
            </ProviderStoreProvider>
          </ProviderAuthProvider>
        </PatientsProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
