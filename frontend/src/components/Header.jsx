// src/components/Header.jsx
export default function Header({ view, onView, apiOnline, user, onLogout }) {
  return (
    <header className="tt-header">
      <div className="tt-logo">
        <span className="tt-logo-icon">⌨</span>
        <span className="tt-logo-word">swift</span>
        <span className="tt-logo-accent">TYPE</span>
      </div>
      <div className="tt-header-tagline">AI typing performance studio</div>
      <div className="tt-header-status" title="Backend API reachability">
        <span className={`tt-api-dot${apiOnline === null ? " pending" : apiOnline ? " online" : " offline"}`} />
        <span className="tt-api-label">
          {apiOnline === null ? "API ..." : apiOnline ? "API online" : "API offline"}
        </span>
      </div>
      
      {user && (
        <div className="tt-user-info">
          <span className="tt-user-name">Welcome, {user.username}</span>
          <button className="tt-logout-btn" onClick={onLogout}>Logout</button>
        </div>
      )}
      
      <nav className="tt-nav">
        <button className={`tt-nav-btn${view === "test"        ? " active" : ""}`} onClick={() => onView("test")}>Test</button>
        <button className={`tt-nav-btn${view === "leaderboard" ? " active" : ""}`} onClick={() => onView("leaderboard")}>Leaderboard</button>
      </nav>
    </header>
  );
}
