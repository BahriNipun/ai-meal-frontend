import { useEffect, useState } from "react";
import { useMsal } from "@azure/msal-react";
import { EventType, InteractionStatus } from "@azure/msal-browser";

export default function AuthGate({ children, scope }) {
  const { instance, accounts, inProgress } = useMsal();
  const [restored, setRestored] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const account = instance.getActiveAccount() ?? restored;

  useEffect(() => {
    const id = instance.addEventCallback(event => {
      if (event.eventType === EventType.LOGIN_SUCCESS) {
        instance.setActiveAccount(event.payload.account);
      }
      if (event.eventType === EventType.LOGIN_FAILURE) {
        setError("Sign-in did not finish. Try again or contact your administrator.");
        setPending(false);
      }
    });
    return () => instance.removeEventCallback(id);
  }, [instance]);

  useEffect(() => {
    if (!account && accounts.length === 1 && inProgress === InteractionStatus.None) {
      instance.setActiveAccount(accounts[0]);
      setRestored(accounts[0]);
    }
  }, [instance, account, accounts, inProgress]);

  async function redirect() {
    setPending(true);
    setError("");
    try {
      sessionStorage.removeItem("mealCoach.profileId");
      if (account) await instance.logoutRedirect({ account });
      else await instance.loginRedirect({ scopes: ["openid", "profile", scope], prompt: "select_account" });
    } catch {
      setError("Could not complete the request. Please try again.");
      setPending(false);
    }
  }

  if (pending || inProgress !== InteractionStatus.None) {
    return <main className="frame my-5" role="status">Updating your session...</main>;
  }

  if (!account && accounts.length === 1) return <main role="status">Restoring session...</main>;
  if (!account) return <main className="frame auth-card">
    <div className="brand"><span><i className="bi bi-leaf-fill" /></span>Meal Coach</div>
    <h1 className="h3 mt-4">Sign in to your journal</h1>
    <p>Use your Microsoft work or school account.</p>
    {error && <p role="alert">{error}</p>}
    <button className="action" onClick={redirect}>Sign in with Microsoft</button>
    <p className="small mt-4 mb-0">Use synthetic data only during the preview.</p>
  </main>;

  return <div key={account.homeAccountId}>
    <div className="frame d-flex flex-wrap gap-2 align-items-center py-1 small">
      <strong className="me-auto">Meal Coach preview</strong>
      {error && <span role="alert">{error}</span>}
      <span className="text-break">{account.name || account.username}</span>
      <button className="plain" onClick={redirect}>Sign out</button>
    </div>
    {children}
  </div>;
}
