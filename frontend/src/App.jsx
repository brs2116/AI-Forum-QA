import { useEffect, useState } from "react";
import {
  signUp,
  confirmSignUp,
  signIn,
  signOut,
  getCurrentUser,
} from "aws-amplify/auth";

import Dashboard from "./components/Dashboard";
import "./App.css";

function App() {
  const [mode, setMode] = useState("login");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [confirmationCode, setConfirmationCode] = useState("");
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function checkUser() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch {
        setUser(null);
      }
    }

    checkUser();
  }, []);

  async function handleRegister(e) {
    e.preventDefault();
    setMessage("");

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await signUp({
        username: username.trim(),
        password,
        options: {
          userAttributes: {
            email: email.trim(),
          },
        },
      });

      setMessage(
        "Account created! Check your email for the confirmation code.",
      );

      setConfirmationCode("");
      setMode("confirm");
    } catch (error) {
      setMessage(error.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await confirmSignUp({
        username: username.trim(),
        confirmationCode: confirmationCode.trim(),
      });

      setMessage("Email confirmed! You can now sign in.");

      setPassword("");
      setConfirmPassword("");
      setConfirmationCode("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      setMode("login");
    } catch (error) {
      setMessage(error.message || "Confirmation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const result = await signIn({
        username: email.trim(),
        password,
      });

      if (result.isSignedIn) {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } else {
        setMessage("Additional sign-in steps are required.");
      }
    } catch (error) {
      setMessage(error.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();

      setUser(null);
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      setMode("login");
    } catch (error) {
      setMessage(error.message || "Logout failed.");
    }
  }

  function switchMode(newMode) {
    setMessage("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setMode(newMode);
  }

  if (user) {
    return <Dashboard user={user} onLogout={handleLogout} />;
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon">Q</div>
          <h1>AI Forum</h1>
          <p>Ask questions, share ideas, and learn together.</p>
        </div>

        <div className="auth-heading">
          <h2>
            {mode === "login" && "Welcome back"}
            {mode === "register" && "Join AI Forum"}
            {mode === "confirm" && "Verify your email"}
          </h2>

          <p>
            {mode === "login" && "Sign in to continue to your community."}
            {mode === "register" &&
              "Create your account and become part of the community."}
            {mode === "confirm" &&
              "Enter the confirmation code sent to your email address."}
          </p>
        </div>

        {mode === "confirm" ? (
          <form onSubmit={handleConfirm} className="auth-form">
            <label>Email confirmation code</label>

            <input
              type="text"
              placeholder="Enter confirmation code"
              value={confirmationCode}
              onChange={(e) => setConfirmationCode(e.target.value)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify email"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={mode === "login" ? handleLogin : handleRegister}
            className="auth-form"
          >
            {mode === "register" && (
              <>
                <label>Username</label>

                <input
                  type="text"
                  placeholder="Choose a username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </>
            )}

            <label>Email address</label>

            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Password</label>

            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <label className="show-password-checkbox">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
              />
              Show password
            </label>

            {mode === "register" && (
              <>
                <label>Confirm password</label>

                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />

                <label className="show-password-checkbox">
                  <input
                    type="checkbox"
                    checked={showConfirmPassword}
                    onChange={(e) => setShowConfirmPassword(e.target.checked)}
                  />
                  Show confirm password
                </label>
              </>
            )}

            <button type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>
        )}

        {message && (
          <div className="auth-message" role="status">
            {message}
          </div>
        )}

        <div className="auth-footer">
          {mode === "login" && (
            <p>
              New to AI Forum?{" "}
              <button type="button" onClick={() => switchMode("register")}>
                Create an account
              </button>
            </p>
          )}

          {mode === "register" && (
            <p>
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("login")}>
                Sign in
              </button>
            </p>
          )}

          {mode === "confirm" && (
            <p>
              Already confirmed?{" "}
              <button type="button" onClick={() => switchMode("login")}>
                Sign in
              </button>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
