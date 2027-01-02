import axios from "axios";

export class ApiError extends Error {
  constructor(message, status = null, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_URL?.trim().replace(/\/+$/, "") || "/api",
  timeout: 90000,
  headers: { Accept: "application/json" },
});

export function configureAccess(instance, scope) {
  return apiClient.interceptors.request.use(async config => {
    const target = new URL(apiClient.getUri(config), window.location.origin);
    if (target.origin !== window.location.origin || !target.pathname.startsWith("/api/")) {
      throw new ApiError("Untrusted API destination.");
    }
    const account = instance.getActiveAccount();
    if (!account) throw new ApiError("Sign in again.", 401);
    let result;
    try {
      result = await instance.acquireTokenSilent({ account, scopes: [scope] });
    } catch {
      throw new ApiError("Could not renew your session. Sign out and sign in again.", 401);
    }
    if (account.homeAccountId !== instance.getActiveAccount()?.homeAccountId) {
      throw new ApiError("Account changed.", 401);
    }
    config.headers.Authorization = "Bearer " + result.accessToken;
    return config;
  });
}

apiClient.interceptors.response.use(
  ({ data, status }) => {
    // A misconfigured SPA proxy can return index.html with HTTP 200.
    if (!data || typeof data !== "object") {
      throw new ApiError("Expected a JSON response from the API.", status, "INVALID_RESPONSE");
    }
    return data;
  },
  (error) => {
    if (error instanceof ApiError || axios.isCancel(error)) throw error;
    const { response, code } = error;
    const message = response?.data?.error;
    if (response) {
      throw new ApiError(
        typeof message === "string" && message ? message : `Request failed (HTTP ${response.status}).`,
        response.status, code
      );
    }
    const timeout = code === "ECONNABORTED" || code === "ETIMEDOUT";
    throw new ApiError(timeout ? "The API request timed out." : "Could not reach the API.", null, code);
  }
);

export default apiClient;
