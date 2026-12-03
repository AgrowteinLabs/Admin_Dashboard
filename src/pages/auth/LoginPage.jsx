import { useContext, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  MdLockOutline,
  MdEmail,
  MdVisibility,
  MdVisibilityOff,
  MdOutlineDevices,
  MdOutlineSecurity,
  MdOutlineNotificationsActive,
  MdOutlineDarkMode,
  MdOutlineLightMode,
} from "react-icons/md";
import LogoLeaf from "../../assets/images/Logo_leaf.png";
import { useAuth } from "../../context/AuthContext";
import { ThemeContext } from "../../context/ThemeContext";
import { LIGHT_THEME } from "../../constants/themeConstants";
import "./LoginPage.scss";

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const { theme, toggleTheme } = useContext(ThemeContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() =>
    searchParams.get("reason") === "suspended"
      ? "Your account has been suspended. Please contact a platform administrator."
      : ""
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(email.trim(), password);
    setSubmitting(false);

    if (res.success) {
      navigate("/", { replace: true });
    } else {
      setError(res.message || "Authentication failed.");
    }
  };

  return (
    <div className="login-page">
      {/* Left Brand Showcase */}
      <section className="login-brand-panel">
        <div className="brand-top">
          <img src={LogoLeaf} alt="Agrowtein" />
          <div>
            <div className="brand-title">AGROWTEIN</div>
            <div className="brand-tag">Smart Agriculture Platform</div>
          </div>
        </div>

        <div className="brand-hero">
          <h2>Unified IoT Fleet &amp; Platform Operations</h2>
          <p>
            Monitor live ESP32 telemetry, provision devices, manage customer
            access, and enforce billing controls from a single console.
          </p>

          <div className="brand-features">
            <div className="brand-feature-item">
              <MdOutlineDevices size={20} />
              <span>Real-time Fleet Diagnostics, Remote Relays &amp; Billing</span>
            </div>
            <div className="brand-feature-item">
              <MdOutlineSecurity size={20} />
              <span>Role Governance, Active Sessions &amp; Audit Trails</span>
            </div>
            <div className="brand-feature-item">
              <MdOutlineNotificationsActive size={20} />
              <span>Customer Support Triage &amp; FCM Push Broadcasts</span>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          Agrowtein Admin Console • Authorized Personnel Only
        </div>
      </section>

      {/* Right Login Form */}
      <section className="login-form-panel">
        <button
          type="button"
          className="btn-icon login-theme-btn"
          onClick={toggleTheme}
          title="Toggle color theme"
          aria-label="Toggle color theme"
        >
          {theme === LIGHT_THEME ? (
            <MdOutlineDarkMode size={18} />
          ) : (
            <MdOutlineLightMode size={18} />
          )}
        </button>

        <div className="login-card">
          <div className="mobile-brand">
            <img src={LogoLeaf} alt="Agrowtein" />
            <span>AGROWTEIN ADMIN</span>
          </div>

          <div className="login-heading">
            <h1>Welcome back</h1>
            <p>Sign in with your administrator credentials</p>
          </div>

          {error && <div className="login-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-field">
              <label htmlFor="login-email">Email Address</label>
              <div className="input-wrap">
                <span className="input-icon-left">
                  <MdEmail size={17} />
                </span>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@agrowtein.com"
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <div className="input-wrap has-right-btn">
                <span className="input-icon-left">
                  <MdLockOutline size={17} />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <MdVisibilityOff size={18} />
                  ) : (
                    <MdVisibility size={18} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary login-submit-btn"
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

export default LoginPage;
