import React from "react";
import ReactDOM from "react-dom/client";
import { MsalProvider } from "@azure/msal-react";
import { PublicClientApplication, BrowserCacheLocation } from "@azure/msal-browser";
import "./index.css";
import App from "./App";
import { configureAccess } from "./api/apiClient";
import AuthGate from "./AuthGate";
import reportWebVitals from "./reportWebVitals";

const root = ReactDOM.createRoot(document.getElementById("root"));
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

async function start() {
  const response = await fetch("/auth-config.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Missing configuration");
  const config = await response.json();
  const tenant = config.tenantId ?? process.env.REACT_APP_ENTRA_TENANT_ID;
  const clientId = config.clientId ?? process.env.REACT_APP_ENTRA_CLIENT_ID;
  if (!guid.test(tenant) || !guid.test(clientId)) throw new Error("Invalid Entra IDs");

  const apiId = config.apiClientId || process.env.REACT_APP_ENTRA_API_CLIENT_ID || "f4b83178-2f1b-4864-9d4f-013a00170e55";
  if (!guid.test(apiId)) throw new Error("Invalid API client ID");
  const scope = "api://" + apiId + "/Meal.Access";
  const instance = new PublicClientApplication({
    auth: {
      clientId,
      authority: "https://login.microsoftonline.com/" + tenant,
      redirectUri: window.location.origin + "/",
      postLogoutRedirectUri: window.location.origin + "/",
    },
    cache: { cacheLocation: BrowserCacheLocation.SessionStorage },
  });
  await instance.initialize();
  configureAccess(instance, scope);
  root.render(
    <React.StrictMode>
      <MsalProvider instance={instance}>
        <AuthGate scope={scope}><App /></AuthGate>
      </MsalProvider>
    </React.StrictMode>
  );
}

root.render(<main className="frame" role="status">Starting Meal Coach...</main>);
start().catch(() => root.render(
  <main className="frame my-5" role="alert">
    Sign-in unavailable. Check the Entra tenant and client IDs, browser storage and secure connection.
  </main>
));
reportWebVitals();
