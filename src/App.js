import { useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { getProfile } from "./api/userApi";
import Glucose from "./components/Glucose";
import Trends from "./components/Trends";
import FoodDashboard from "./components/FoodDashboard";
import Dashboard from "./components/Dashboard";
import MealPlanner from "./components/MealPlanner";
import { MealForm } from "./components/MealForm";
import "./App.css";

const pages = ["Overview", "Foods", "Trends", "Glucose", "Meal Ideas"];

export default function App() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getProfile(controller.signal).then(profile => {
      if (!controller.signal.aborted) setUser(profile);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <main className="frame my-5">
    <p role="alert">{error}</p>
    <button className="action" onClick={() => { setError(""); setAttempt(n => n + 1); }}>Retry</button>
  </main>;
  if (!user) return <main className="frame my-5" role="status">Loading your journal...</main>;
  return <Journal key={user.id} user={user} />;
}

function Journal({ user }) {
  const [page, setPage] = useState("Overview");
  const [journal, setJournal] = useState([]);

  const [logging, setLogging] = useState(false);
  const [linkedMeal, setLinkedMeal] = useState(null);

  function logMeal() {
    setLogging(true);
  }

  function navigate(name) {
    setLinkedMeal(null);
    setPage(name);
  }

  function showReadings(entry) {
    setLinkedMeal({ mealId: entry.mealId, userId: user.id, type: entry.type, meal: entry.meal });
    setPage("Glucose");
  }

  const meal = user && linkedMeal?.userId === user.id ? linkedMeal : null;

  function record(entry) {
    setJournal(prev => [entry, ...prev]);
    navigate("Overview");
  }

  return <>
    <header className="top">
      <div className="frame toolbar">
        <div className="brand"><span><i className="bi bi-leaf-fill" /></span>Meal Coach</div>
        <nav aria-label="Main">
          {pages.map(name => <button key={name} aria-current={page === name ? "page" : undefined}
            onClick={() => navigate(name)}>{name}</button>)}
        </nav>
      </div>
    </header>
    <main className="frame" key={user?.id || "guest"}>
      {page === "Glucose" ? <Glucose key={meal?.mealId || "all"} user={user} meal={meal}
        onAll={() => navigate("Glucose")} onLog={logMeal} /> :
        page === "Trends" ? <Trends user={user} onLog={logMeal} /> :
        page === "Foods" ? <FoodDashboard user={user} onLog={logMeal} /> :
        page === "Meal Ideas" ? <MealPlanner user={user} onLog={logMeal} /> :
        <Dashboard user={user} entries={journal} onLog={logMeal}
          onIdeas={() => navigate("Meal Ideas")} onReadings={showReadings} />}
      {logging && user && <MealForm user={user} onSave={record} close={() => setLogging(false)} />}
    </main>
  </>;
}
