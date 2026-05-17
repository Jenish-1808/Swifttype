import { useState } from "react";
import "./Auth.css";

export default function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    password_confirm: ""
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    // Clear field-specific error when user types
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: null });
    }
  };

  const calculateStrength = (pass) => {
    let score = 0;
    if (!pass) return 0;
    if (pass.length > 5) score += 1;
    if (pass.length > 8) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;
    return Math.min(score, 4); // Max 4
  };

  const strength = calculateStrength(formData.password);
  const strengthLabels = ["Weak", "Fair", "Good", "Strong", "Excellent"];
  const strengthColors = ["var(--wrong)", "var(--gold)", "var(--cyan-dim)", "var(--correct)", "var(--correct)"];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    try {
      const endpoint = isLogin ? "/api/auth/login/" : "/api/auth/register/";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("access_token", data.access);
        localStorage.setItem("refresh_token", data.refresh);
        localStorage.setItem("user", JSON.stringify(data.user));
        onLogin(data.user);
      } else {
        // Parse Django DRF errors gracefully
        let parsedErrors = {};
        if (data.non_field_errors) {
          parsedErrors.general = data.non_field_errors[0];
        } else if (data.detail) {
           parsedErrors.general = data.detail;
        } else {
          for (const key in data) {
            if (Array.isArray(data[key])) {
              parsedErrors[key] = data[key][0];
            } else {
              parsedErrors[key] = data[key];
            }
          }
        }
        setErrors(parsedErrors);
      }
    } catch (error) {
      setErrors({ general: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="tt-logo" style={{ justifyContent: "center", marginBottom: "24px" }}>
          <span className="tt-logo-icon">⌨</span>
          <span className="tt-logo-word">swift</span>
          <span className="tt-logo-accent">TYPE</span>
        </div>
        
        <h2 className="auth-title">{isLogin ? "System Access" : "Initialize Agent"}</h2>
        
        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group" style={{ animation: "fadeUp 0.3s ease both" }}>
              <label htmlFor="username">Username</label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
                placeholder="Agent designation"
                autoComplete="username"
                autoFocus
              />
              {errors.username && <span className="auth-error">{errors.username}</span>}
            </div>
          )}

          <div className="form-group" style={{ animation: "fadeUp 0.4s ease both" }}>
            <label htmlFor="email">Email Array</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="agent@domain.com"
              autoComplete="email"
              autoFocus={isLogin}
            />
            {errors.email && <span className="auth-error">{errors.email}</span>}
          </div>

          <div className="form-group" style={{ animation: "fadeUp 0.5s ease both" }}>
            <label htmlFor="password">Passkey</label>
            <div className="auth-password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={isLogin ? undefined : 8}
                placeholder="••••••••"
                autoComplete={isLogin ? "current-password" : "new-password"}
              />
              <button 
                type="button" 
                className="auth-pwd-toggle"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? "👁" : "👁‍🗨"}
              </button>
            </div>
            {errors.password && <span className="auth-error">{errors.password}</span>}
            
            {!isLogin && formData.password && (
              <div className="auth-strength-meter">
                <div className="auth-strength-bar">
                  <div 
                    className="auth-strength-fill" 
                    style={{ 
                      width: `${(strength / 4) * 100}%`,
                      backgroundColor: strengthColors[strength]
                    }} 
                  />
                </div>
                <span className="auth-strength-label" style={{ color: strengthColors[strength] }}>
                  {strengthLabels[strength]}
                </span>
              </div>
            )}
          </div>

          {!isLogin && (
            <div className="form-group" style={{ animation: "fadeUp 0.6s ease both" }}>
              <label htmlFor="password_confirm">Verify Passkey</label>
              <input
                type={showPassword ? "text" : "password"}
                id="password_confirm"
                name="password_confirm"
                value={formData.password_confirm}
                onChange={handleChange}
                required
                minLength={8}
                placeholder="••••••••"
                autoComplete="new-password"
              />
              {errors.password_confirm && <span className="auth-error">{errors.password_confirm}</span>}
            </div>
          )}

          {errors.general && (
            <div className="auth-error-banner" style={{ animation: "shake 0.4s ease" }}>
              ⚠️ {errors.general}
            </div>
          )}

          <button type="submit" disabled={loading} className="auth-submit-btn" style={{ animation: "fadeUp 0.7s ease both" }}>
            {loading ? (
              <div className="auth-loading-wrap">
                <div className="tt-spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }}/>
                <span>{isLogin ? "Authenticating..." : "Creating..."}</span>
              </div>
            ) : (
              <span>{isLogin ? "ACCESS_GRANT" : "INIT_SEQUENCE"}</span>
            )}
          </button>
        </form>

        <div className="auth-switch" style={{ animation: "fadeIn 1s ease both" }}>
          <p>
            {isLogin ? "No active designation?" : "Already initialized?"}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setErrors({});
                setFormData({ username: "", email: "", password: "", password_confirm: "" });
                setShowPassword(false);
              }}
              className="auth-switch-btn"
            >
              {isLogin ? "Sign Up" : "Log In"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
