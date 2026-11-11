import { useEffect, useRef, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";

import {
  getQuestion,
  createAnswer,
  recordQuestionView,
  getQuestionLikes,
  likeQuestion,
  unlikeQuestion,
  getAnswerLikes,
  likeAnswer,
  unlikeAnswer,
  getAnswerReplies,
  createAnswerReply,
} from "../services/api";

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

  // Question like state
  const [questionLike, setQuestionLike] = useState({
    liked: false,
    like_count: 0,
  });

  // Answer like states
  const [answerLikes, setAnswerLikes] = useState({});
  const [likeLoading, setLikeLoading] = useState({});

  // Reply states
  const [replies, setReplies] = useState({});
  const [replyContent, setReplyContent] = useState({});
  const [replyOpen, setReplyOpen] = useState({});
  const [replySubmitting, setReplySubmitting] = useState({});

  const viewedQuestionId = useRef(null);

  // Load question and answer likes
  async function loadLikes(loadedAnswers) {
    try {
      const result = await getQuestionLikes(questionId);

      setQuestionLike({
        liked: result.liked,
        like_count: result.like_count,
      });
    } catch (err) {
      console.error("Could not load question likes:", err);
    }

    const studentAnswers = loadedAnswers.filter(
      (answer) => answer.answer_id && answer.answer_type !== "AI",
    );

    const results = await Promise.all(
      studentAnswers.map(async (answer) => {
        try {
          const result = await getAnswerLikes(answer.answer_id);

          return {
            id: answer.answer_id,
            liked: result.liked,
            like_count: result.like_count,
          };
        } catch (err) {
          console.error("Could not load answer likes:", err);

          return {
            id: answer.answer_id,
            liked: false,
            like_count: 0,
          };
        }
      }),
    );

    const likesMap = {};

    results.forEach((item) => {
      likesMap[item.id] = {
        liked: item.liked,
        like_count: item.like_count,
      };
    });

    setAnswerLikes(likesMap);
  }

  // Load replies for student answers
  async function loadReplies(loadedAnswers) {
    const studentAnswers = loadedAnswers.filter(
      (answer) => answer.answer_id && answer.answer_type !== "AI",
    );

    const results = await Promise.all(
      studentAnswers.map(async (answer) => {
        try {
          const result = await getAnswerReplies(answer.answer_id);

          return {
            id: answer.answer_id,
            replies: result.replies || [],
          };
        } catch (err) {
          console.error("Could not load replies:", err);

          return {
            id: answer.answer_id,
            replies: [],
          };
        }
      }),
    );

    const repliesMap = {};

    results.forEach((item) => {
      repliesMap[item.id] = item.replies;
    });

    setReplies(repliesMap);
  }

  // Load question details
  async function loadQuestion(recordView = false) {
    setLoading(true);
    setError("");

    try {
      const data = await getQuestion(questionId);
      const loadedQuestion = data.question;

      setQuestion(loadedQuestion);

      const loadedAnswers = loadedQuestion?.answers || data.answers || [];

      setAnswers(loadedAnswers);
      setViewCount(Number(loadedQuestion?.view_count) || 0);

      await Promise.all([loadLikes(loadedAnswers), loadReplies(loadedAnswers)]);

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

  // Like or unlike the question
  async function handleQuestionLike() {
    if (likeLoading.question) return;

    setLikeLoading((prev) => ({
      ...prev,
      question: true,
    }));

    try {
      const result = questionLike.liked
        ? await unlikeQuestion(questionId)
        : await likeQuestion(questionId);

      setQuestionLike({
        liked: result.liked,
        like_count: result.like_count,
      });
    } catch (err) {
      setError(err.message || "Could not update question like.");
    } finally {
      setLikeLoading((prev) => ({
        ...prev,
        question: false,
      }));
    }
  }

  // Like or unlike a student answer
  async function handleAnswerLike(answerId) {
    if (likeLoading[answerId]) return;

    const currentLike = answerLikes[answerId] || {
      liked: false,
      like_count: 0,
    };

    setLikeLoading((prev) => ({
      ...prev,
      [answerId]: true,
    }));

    try {
      const result = currentLike.liked
        ? await unlikeAnswer(answerId)
        : await likeAnswer(answerId);

      setAnswerLikes((prev) => ({
        ...prev,
        [answerId]: {
          liked: result.liked,
          like_count: result.like_count,
        },
      }));
    } catch (err) {
      setError(err.message || "Could not update answer like.");
    } finally {
      setLikeLoading((prev) => ({
        ...prev,
        [answerId]: false,
      }));
    }
  }

  // Open or close reply form
  function toggleReply(answerId) {
    setReplyOpen((prev) => ({
      ...prev,
      [answerId]: !prev[answerId],
    }));
  }

  // Submit a reply
  async function handleReplySubmit(answerId, e) {
    e.preventDefault();

    const text = (replyContent[answerId] || "").trim();

    if (!text) return;

    setReplySubmitting((prev) => ({
      ...prev,
      [answerId]: true,
    }));

    setError("");
    setMessage("");

    try {
      await createAnswerReply(answerId, text);

      setReplyContent((prev) => ({
        ...prev,
        [answerId]: "",
      }));

      const result = await getAnswerReplies(answerId);

      setReplies((prev) => ({
        ...prev,
        [answerId]: result.replies || [],
      }));

      setMessage("Your reply was submitted successfully!");
    } catch (err) {
      setError(err.message || "Could not submit your reply.");
    } finally {
      setReplySubmitting((prev) => ({
        ...prev,
        [answerId]: false,
      }));
    }
  }

  // Submit a student answer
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

        {/* Question section */}
        <section className="question-details-card">
          <span className="eyebrow">COMMUNITY QUESTION</span>

          <h1>{question.title}</h1>

          {/* Question author's username */}
          <p className="question-author">
            Asked by: <strong>{question.author_name || "Unknown User"}</strong>
          </p>

          <p className="question-content">{question.content}</p>

          <div className="question-stats">
            <span className="question-view-count">👁 {viewCount} views</span>
          </div>

          <button
            className={`like-button ${questionLike.liked ? "liked" : ""}`}
            onClick={handleQuestionLike}
            disabled={likeLoading.question}
            aria-label={
              questionLike.liked ? "Unlike question" : "Like question"
            }
          >
            <Heart
              size={18}
              fill={questionLike.liked ? "currentColor" : "none"}
              strokeWidth={2}
            />
            {questionLike.liked ? "Liked" : "Like"} ({questionLike.like_count})
          </button>

          <span className="ai-status">AI Status: {question.answer_status}</span>
        </section>

        {/* Answers section */}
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

              {/* Like and Reply buttons for student answers */}
              {answer.answer_id && answer.answer_type !== "AI" && (
                <div className="answer-actions">
                  <button
                    className={`like-button ${
                      answerLikes[answer.answer_id]?.liked ? "liked" : ""
                    }`}
                    onClick={() => handleAnswerLike(answer.answer_id)}
                    disabled={likeLoading[answer.answer_id]}
                    aria-label={
                      answerLikes[answer.answer_id]?.liked
                        ? "Unlike answer"
                        : "Like answer"
                    }
                  >
                    <Heart
                      size={18}
                      fill={
                        answerLikes[answer.answer_id]?.liked
                          ? "currentColor"
                          : "none"
                      }
                      strokeWidth={2}
                    />
                    {answerLikes[answer.answer_id]?.liked ? "Liked" : "Like"} (
                    {answerLikes[answer.answer_id]?.like_count || 0})
                  </button>

                  <button
                    className="reply-button"
                    onClick={() => toggleReply(answer.answer_id)}
                  >
                    <MessageCircle size={18} />
                    {replyOpen[answer.answer_id] ? "Cancel" : "Reply"}
                  </button>
                </div>
              )}

              {/* Replies section */}
              {answer.answer_id && answer.answer_type !== "AI" && (
                <div className="replies-section">
                  <h4>Replies ({(replies[answer.answer_id] || []).length})</h4>

                  {(replies[answer.answer_id] || []).map((reply) => (
                    <div className="reply-card" key={reply.reply_id}>
                      <strong>{reply.author_name || "User"}</strong>

                      <p>{reply.content}</p>

                      <small>
                        {reply.created_at
                          ? new Date(reply.created_at).toLocaleString()
                          : ""}
                      </small>
                    </div>
                  ))}

                  {/* Reply form */}
                  {replyOpen[answer.answer_id] && (
                    <form
                      className="reply-form"
                      onSubmit={(e) => handleReplySubmit(answer.answer_id, e)}
                    >
                      <textarea
                        placeholder="Write your reply..."
                        value={replyContent[answer.answer_id] || ""}
                        onChange={(e) =>
                          setReplyContent((prev) => ({
                            ...prev,
                            [answer.answer_id]: e.target.value,
                          }))
                        }
                        maxLength={5000}
                        required
                      />

                      <button
                        type="submit"
                        disabled={replySubmitting[answer.answer_id]}
                      >
                        {replySubmitting[answer.answer_id]
                          ? "Sending..."
                          : "Send Reply"}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </article>
          ))
        )}

        {/* Write an answer */}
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
