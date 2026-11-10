import { fetchAuthSession } from "aws-amplify/auth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

async function apiRequest(path, options = {}) {
  const session = await fetchAuthSession();
  const token = session.tokens?.accessToken?.toString();

  if (!token) {
    throw new Error("You must be logged in to use the forum.");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "API request failed.");
  }

  return data;
}

// Get all questions
export function getQuestions() {
  return apiRequest("/questions");
}

// Create a question
export function createQuestion(title, content) {
  return apiRequest("/questions", {
    method: "POST",
    body: JSON.stringify({ title, content }),
  });
}

// Get one question and its answers
export function getQuestion(questionId) {
  return apiRequest(`/questions/${encodeURIComponent(questionId)}`);
}

// Create an answer
export function createAnswer(questionId, content) {
  return apiRequest(`/questions/${encodeURIComponent(questionId)}/answers`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

// Create a notification
export function createNotification(
  message,
  notificationType = "GENERAL",
  questionId = "",
) {
  return apiRequest("/notifications", {
    method: "POST",
    body: JSON.stringify({
      message,
      notification_type: notificationType,
      question_id: questionId,
    }),
  });
}

// Get notifications
export function getNotifications() {
  return apiRequest("/notifications");
}

// Record a question view
export function recordQuestionView(questionId) {
  return apiRequest(`/questions/${encodeURIComponent(questionId)}/views`, {
    method: "POST",
  });
}

// Question likes
export function getQuestionLikes(questionId) {
  return apiRequest(
    `/questions/${encodeURIComponent(questionId)}/likes`
  );
}

export function likeQuestion(questionId) {
  return apiRequest(
    `/questions/${encodeURIComponent(questionId)}/likes`,
    { method: "POST" }
  );
}

export function unlikeQuestion(questionId) {
  return apiRequest(
    `/questions/${encodeURIComponent(questionId)}/likes`,
    { method: "DELETE" }
  );
}

// Student answer likes
export function getAnswerLikes(answerId) {
  return apiRequest(
    `/answers/${encodeURIComponent(answerId)}/likes`
  );
}

export function likeAnswer(answerId) {
  return apiRequest(
    `/answers/${encodeURIComponent(answerId)}/likes`,
    { method: "POST" }
  );
}

export function unlikeAnswer(answerId) {
  return apiRequest(
    `/answers/${encodeURIComponent(answerId)}/likes`,
    { method: "DELETE" }
  );
}


// Get replies for a student answer
export function getAnswerReplies(answerId) {
  return apiRequest(
    `/answers/${encodeURIComponent(answerId)}/replies`
  );
}

// Create a reply to a student answer
export function createAnswerReply(answerId, content) {
  return apiRequest(
    `/answers/${encodeURIComponent(answerId)}/replies`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    }
  );
}

