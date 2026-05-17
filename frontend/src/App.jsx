// src/App.jsx
import { useState, useEffect } from "react";
import "./styles/globals.css";
import "./styles/TypingTest.css";

import Header      from "./components/Header";
import TypingTest  from "./components/TypingTest";
import Leaderboard from "./components/Leaderboard";
import Auth        from "./components/Auth";
import { pingWordsApi } from "./services/api";
import { getUser, clearTokens } from "./services/auth";

export default function App() {
  const [view, setView] = useState("test");
  const [apiOnline, setApiOnline] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    const currentUser = getUser();
    setUser(currentUser);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const check = () => {
      pingWordsApi().then((ok) => {
        if (!cancelled) setApiOnline(ok);
      });
    };
    check();
    const t = setInterval(check, 30000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    clearTokens();
    setUser(null);
  };

  if (loading) {
    return <div className="tt-app">Loading...</div>;
  }

  if (!user) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <div className="tt-app">
      <Header 
        view={view} 
        onView={setView} 
        apiOnline={apiOnline}
        user={user}
        onLogout={handleLogout}
      />
      {view === "test"        && <TypingTest user={user}/>}
      {view === "leaderboard" && (
        <div className="tt-content">
          <Leaderboard/>
        </div>
      )}
    </div>
  );
}
