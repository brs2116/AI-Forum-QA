import { useEffect, useRef, useState } from "react";
import { getQuestion, createAnswer, recordQuestionView } from "../services/api";
import "./QuestionDetails.css";

function QuestionDetails({ questionId, onBack }) {
  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [viewCount, setViewCount] = useState(0);

  const viewedQuestionId = useRef(null);

  async function loadQuestion(recordView = false) {
    setLoading(true);
    setError("");

    try {
      const data = await getQuestion(questionId);

      const loadedQuestion = data.question;

      setQuestion(loadedQuestion);
      setAnswers(loadedQuestion?.answers || data.answers || []);
      setViewCount(Number(loadedQuestion?.view_count) || 0);

      // Record a view only when opening the question
      if (recordView) {
        try {
          const viewData = await recordQuestionView(questionId);

          const updatedCount = viewData.question?.view_count;

          if (updatedCount !== undefined) {
            setViewCount(Number(updatedCount));
          }
        } catch (viewError) {
          console.error("Could not record question view:", viewError);
        }
      }
    } catch (err) {
      setError(err.message || "Could not load question.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (viewedQuestionId.current === questionId) {
      return;
    }

    viewedQuestionId.current = questionId;
    loadQuestion(true);
  }, [questionId]);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!content.trim()) {
      setError("Please write an answer before submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      await createAnswer(questionId, content.trim());

      setContent("");
      setMessage("Your answer was submitted successfully!");

      // Reload question without recording another view
      await loadQuestion();
    } catch (err) {
      setError(err.message || "Could not submit your answer.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="details-container loading-container">
        <div className="loading-spinner"></div>
        <p>Loading question...</p>
      </main>
    );
  }

  if (error && !question) {
    return (
      <main className="details-container">
        <p className="details-error" role="alert">
          {error}
        </p>

        <button className="back-button" onClick={onBack}>
          Back to Dashboard
        </button>
      </main>
    );
  }

  if (!question) {
    return (
      <main className="details-container">
        <p>Question not found.</p>

        <button className="back-button" onClick={onBack}>
          Back to Dashboard
        </button>
      </main>
    );
  }

  return (
    <main className="question-details-page">
      <div className="details-container">
        <button className="back-button" onClick={onBack}>
          ← Back to Dashboard
        </button>

        {/* Question details */}
        <section className="question-details-card">
          <span className="eyebrow">COMMUNITY QUESTION</span>

          <h1>{question.title}</h1>

          <p className="question-content">{question.content}</p>

          <div className="question-stats">
            <span className="question-view-count">👁 {viewCount} views</span>
          </div>

          <span className="ai-status">AI Status: {question.answer_status}</span>
        </section>

        {/* Answers */}
        <h2 className="answers-heading">Answers ({answers.length})</h2>

        {answers.length === 0 ? (
          <div className="no-answers">
            No answers yet. Be the first to contribute!
          </div>
        ) : (
          answers.map((answer, index) => (
            <article className="answer-card" key={answer.answer_id || index}>
              <h3>
                {answer.answer_type === "AI"
                  ? "AI Assistant"
                  : answer.author_name || "User"}
              </h3>

              <p className="answer-content">{answer.content}</p>

              <small className="answer-date">
                {answer.created_at
                  ? new Date(answer.created_at).toLocaleString()
                  : ""}
              </small>
            </article>
          ))
        )}

        {/* Submit an answer */}
        <section className="write-answer-card">
          <h2>Share Your Answer</h2>

          <p>Help the community by sharing what you know.</p>

          <form className="answer-form" onSubmit={handleSubmit}>
            <textarea
              placeholder="Write your answer here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={10000}
              required
            />

            <button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Answer"}
            </button>
          </form>

          {message && (
            <p className="details-success" role="status">
              {message}
            </p>
          )}

          {error && (
            <p className="details-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export default QuestionDetails;
