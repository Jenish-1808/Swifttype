// src/services/auth.js
// ─────────────────────────────────────────────────────────────────────────────
// JWT token management and authentication API calls.
// All URLs are relative — proxy handles routing in dev, same-origin in prod.
// ─────────────────────────────────────────────────────────────────────────────

const API_BASE = "/api";

// ── Token Storage ─────────────────────────────────────────────────────────────

export const getAccessToken  = () => localStorage.getItem("access_token");
export const getRefreshToken = () => localStorage.getItem("refresh_token");
export const getUser = () => {
  try {
    const userStr = localStorage.getItem("user");
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
};

export const setTokens = (accessToken, refreshToken, user) => {
  localStorage.setItem("access_token", accessToken);
  localStorage.setItem("refresh_token", refreshToken);
  localStorage.setItem("user", JSON.stringify(user));
};

export const clearTokens = () => {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user");
};

// ── Authentication API calls ──────────────────────────────────────────────────

export const login = async (email, password) => {
  const response = await fetch(`${API_BASE}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (response.ok) {
    const data = await response.json();
    setTokens(data.access, data.refresh, data.user);
    return data;
  } else {
    const error = await response.json();
    throw error;
  }
};

export const register = async (username, email, password, password_confirm) => {
  const response = await fetch(`${API_BASE}/auth/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password, password_confirm }),
  });

  if (response.ok) {
    const data = await response.json();
    setTokens(data.access, data.refresh, data.user);
    return data;
  } else {
    const error = await response.json();
    throw error;
  }
};

export const logout = async () => {
  const refreshToken = getRefreshToken();
  const accessToken  = getAccessToken();

  if (refreshToken) {
    try {
      await fetch(`${API_BASE}/auth/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        body: JSON.stringify({ refresh: refreshToken }),
      });
    } catch (error) {
      console.error("Logout error:", error);
    }
  }
  
  clearTokens();
};

// ── Token Refresh ─────────────────────────────────────────────────────────────

let isRefreshing = false;
let refreshPromise = null;

/**
 * Attempt to refresh the access token using the stored refresh token.
 * Deduplicates concurrent refresh calls.
 * Returns the new access token, or null if refresh failed.
 */
export const refreshAccessToken = async () => {
  if (isRefreshing) return refreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: refreshToken }),
      });

      if (response.ok) {
        const data = await response.json();
        const user = getUser();
        setTokens(data.access, data.refresh || refreshToken, user);
        return data.access;
      } else {
        clearTokens();
        return null;
      }
    } catch {
      clearTokens();
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};
