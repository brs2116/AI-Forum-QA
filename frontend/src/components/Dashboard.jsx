import { useEffect, useState } from "react";
import { getQuestions, createQuestion } from "../services/api";
import QuestionDetails from "./QuestionDetails";
import "./Dashboard.css";

const navItems = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "explore", label: "Explore Questions", icon: "⌕" },
  { id: "ask", label: "Ask Question", icon: "+" },
  { id: "activity", label: "My Activity", icon: "▤" },
  { id: "profile", label: "Profile", icon: "○" },
];

function Dashboard({ user, onLogout }) {
  const [questions, setQuestions] = useState([]);
  const [activeSection, setActiveSection] = useState("home");
  const [selectedQuestionId, setSelectedQuestionId] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadQuestions() {
    try {
      setLoading(true);
      setError("");

      const data = await getQuestions();
      setQuestions(data.questions || []);
    } catch (err) {
      setError(err.message || "Could not load questions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, []);

  const myQuestions = questions.filter(
    (question) => question.user_id === user?.userId,
  );

  const filteredQuestions = questions.filter((question) => {
    const text = `${question.title || ""} ${question.content || ""}`;
    return text.toLowerCase().includes(search.toLowerCase());
  });

  function openQuestion(questionId) {
    setSelectedQuestionId(questionId);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!title.trim() || !content.trim()) {
      setError("Please enter both a title and question.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setMessage("");

      await createQuestion(title.trim(), content.trim());

      setTitle("");
      setContent("");
      setMessage("Your question was submitted successfully.");

      await loadQuestions();
      setActiveSection("explore");
    } catch (err) {
      setError(err.message || "Could not submit your question.");
    } finally {
      setSubmitting(false);
    }
  }

  // Display each question with its author's username
  function renderQuestionCard(question) {
    return (
      <button
        className="question-card"
        key={question.question_id}
        onClick={() => openQuestion(question.question_id)}
      >
        <div className="question-card-top">
          <span className="question-status">
            {question.answer_status === "ANSWERED"
              ? "AI Answered"
              : question.answer_status === "AI_FAILED"
                ? "AI Unavailable"
                : "Processing"}
          </span>

          <span className="question-date">
            {question.created_at
              ? new Date(question.created_at).toLocaleDateString()
              : ""}
          </span>
        </div>

        <h3>{question.title}</h3>

        <span className="question-author">
          Asked by: <strong>{question.author_name || "Unknown User"}</strong>
        </span>

        <p>{question.content}</p>

        <span className="question-card-link">View discussion →</span>
      </button>
    );
  }

  if (selectedQuestionId) {
    return (
      <QuestionDetails
        questionId={selectedQuestionId}
        onBack={() => {
          setSelectedQuestionId(null);
          loadQuestions();
        }}
      />
    );
  }

  return (
    <div
      className={`dashboard-layout ${
        sidebarCollapsed ? "sidebar-collapsed" : ""
      }`}
    >
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img
            className="sidebar-brand-logo"
            src="/ai-forum-logo.png"
            alt="AI Forum Logo"
          />

          <span className="brand-name">AI Forum</span>
        </div>

        <button
          className="sidebar-toggle"
          onClick={() => setSidebarCollapsed((previous) => !previous)}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? "»" : "«"}
        </button>

        <div className="sidebar-section-label">MENU</div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${
                activeSection === item.id ? "active" : ""
              }`}
              onClick={() => {
                setActiveSection(item.id);
                setMessage("");
                setError("");
              }}
              title={sidebarCollapsed ? item.label : ""}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">
              {(user?.username || "U").charAt(0).toUpperCase()}
            </div>

            <div className="sidebar-user-info">
              <strong>{user?.username || "user"}</strong>
              <span>Forum Member</span>
            </div>
          </div>

          <button className="logout-button" onClick={onLogout}>
            <span className="nav-icon">↪</span>
            <span className="nav-label">Log out</span>
          </button>
        </div>
      </aside>

      {/* MAIN DASHBOARD */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <span className="topbar-label">USER COMMUNITY</span>

            <h2>
              {navItems.find((item) => item.id === activeSection)?.label ||
                "Dashboard"}
            </h2>
          </div>

          <div className="topbar-actions">
            <div className="topbar-avatar">
              {(user?.username || "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          {error && <div className="alert alert-error">{error}</div>}

          {message && <div className="alert alert-success">{message}</div>}

          {/* HOME */}
          {activeSection === "home" && (
            <>
              <section className="home-welcome">
                <span className="eyebrow">WELCOME BACK</span>

                <h1>Hello, {user?.username || "user"}!</h1>

                <p>
                  Ask questions, explore discussions, and learn together with
                  the AI Forum community.
                </p>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <span>Total Questions</span>
                  <strong>{questions.length}</strong>
                </div>

                <div className="stat-card">
                  <span>My Questions</span>
                  <strong>{myQuestions.length}</strong>
                </div>

                <div className="stat-card">
                  <span>AI Answered</span>
                  <strong>
                    {
                      questions.filter(
                        (question) => question.answer_status === "ANSWERED",
                      ).length
                    }
                  </strong>
                </div>
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">COMMUNITY</span>
                    <h2>Recent Questions</h2>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setActiveSection("explore")}
                  >
                    Explore all →
                  </button>
                </div>

                {loading ? (
                  <div className="dashboard-loading">
                    <div className="loading-spinner"></div>
                    <p>Loading questions...</p>
                  </div>
                ) : questions.length === 0 ? (
                  <p className="empty-state">
                    No questions yet. Be the first to ask!
                  </p>
                ) : (
                  <div className="questions-grid">
                    {questions.slice(0, 4).map(renderQuestionCard)}
                  </div>
                )}
              </section>
            </>
          )}

          {/* EXPLORE */}
          {activeSection === "explore" && (
            <section className="content-section">
              <span className="eyebrow">DISCOVER</span>

              <h1>Explore Questions</h1>

              <p className="section-description">
                Find questions and learn from the community.
              </p>

              <input
                className="search-input"
                placeholder="Search questions..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              {loading ? (
                <div className="dashboard-loading">
                  <div className="loading-spinner"></div>
                  <p>Loading questions...</p>
                </div>
              ) : filteredQuestions.length === 0 ? (
                <p className="empty-state">No matching questions found.</p>
              ) : (
                <div className="questions-grid">
                  {filteredQuestions.map(renderQuestionCard)}
                </div>
              )}
            </section>
          )}

          {/* ASK QUESTION */}
          {activeSection === "ask" && (
            <section className="content-section ask-section">
              <span className="eyebrow">COMMUNITY</span>

              <h1>Ask a Question</h1>

              <p className="section-description">
                Describe what you want to learn. The AI assistant will help
                generate an answer.
              </p>

              <form className="ask-form" onSubmit={handleSubmit}>
                <label>Question Title</label>

                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Example: How does cloud computing work?"
                  maxLength={150}
                  required
                />

                <label>Question Details</label>

                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Explain your question in more detail..."
                  rows={7}
                  maxLength={10000}
                  required
                />

                <button
                  className="primary-button"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Question"}
                </button>
              </form>
            </section>
          )}

          {/* MY ACTIVITY */}
          {activeSection === "activity" && (
            <section className="content-section">
              <span className="eyebrow">YOUR CONTRIBUTIONS</span>

              <h1>My Activity</h1>

              <p className="section-description">
                Questions you have submitted.
              </p>

              {loading ? (
                <div className="dashboard-loading">
                  <div className="loading-spinner"></div>
                  <p>Loading your activity...</p>
                </div>
              ) : myQuestions.length === 0 ? (
                <p className="empty-state">
                  You have not submitted any questions yet.
                </p>
              ) : (
                <div className="questions-grid">
                  {myQuestions.map(renderQuestionCard)}
                </div>
              )}
            </section>
          )}

          {/* PROFILE */}
          {activeSection === "profile" && (
            <section className="content-section profile-section">
              <span className="eyebrow">ACCOUNT</span>

              <h1>My Profile</h1>

              <div className="profile-card">
                <div className="profile-avatar">
                  {(user?.username || "U").charAt(0).toUpperCase()}
                </div>

                <h2>{user?.username || "user"}</h2>

                <p>{user?.signInDetails?.loginId || "Forum Member"}</p>

                <div className="profile-detail">
                  <span>Account type</span>
                  <strong>User</strong>
                </div>

                <button
                  className="logout-button profile-logout"
                  onClick={onLogout}
                >
                  Log out
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
