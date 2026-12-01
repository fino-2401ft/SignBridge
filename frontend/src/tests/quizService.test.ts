import { describe, test, expect } from "./testHarness";
import { generateQuizQuestions, evaluateQuizSubmission } from "../services/quizService";
import type { Sign } from "../types/dictionary";

const MOCK_SIGNS: Sign[] = [
  {
    id: "s-1",
    title: "Hello",
    category: "Greetings",
    difficulty: "Easy",
    emoji: "👋",
    videoUrl: "https://example.com/hello.mp4",
    description: "Greeting wave",
    keywords: ["hello", "hi"],
  },
  {
    id: "s-2",
    title: "Thank You",
    category: "Greetings",
    difficulty: "Easy",
    emoji: "🙏",
    videoUrl: "https://example.com/thanks.mp4",
    description: "Gratitude gesture",
    keywords: ["thanks"],
  },
  {
    id: "s-3",
    title: "Water",
    category: "Food",
    difficulty: "Easy",
    emoji: "💧",
    videoUrl: "https://example.com/water.mp4",
    description: "Tap chin with W handshape",
    keywords: ["drink"],
  },
  {
    id: "s-4",
    title: "Friend",
    category: "People",
    difficulty: "Medium",
    emoji: "🤝",
    videoUrl: "https://example.com/friend.mp4",
    description: "Hook index fingers",
    keywords: ["friend"],
  },
  {
    id: "s-5",
    title: "School",
    category: "Places",
    difficulty: "Medium",
    emoji: "🏫",
    videoUrl: "https://example.com/school.mp4",
    description: "Clap hands twice",
    keywords: ["school"],
  },
];

describe("quizService", () => {
  test("returns empty array when fewer than 4 signs are provided", () => {
    const questions = generateQuizQuestions(MOCK_SIGNS.slice(0, 3), 5);
    expect(questions.length).toBe(0);
  });

  test("generates requested number of 4-option questions with valid correctIndex", () => {
    const questions = generateQuizQuestions(MOCK_SIGNS, 4);
    expect(questions.length).toBe(4);
    for (const q of questions) {
      expect(q.options.length).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(4);
      expect(q.options[q.correctIndex]).toBe(q.signTitle);
    }
  });

  test("awards 50 bonus XP when achieving 100% quiz accuracy", () => {
    const questions = generateQuizQuestions(MOCK_SIGNS, 4);
    const perfectAnswers: Record<string, number> = {};
    for (const q of questions) {
      perfectAnswers[q.id] = q.correctIndex;
    }
    const result = evaluateQuizSubmission(questions, perfectAnswers);
    expect(result.correctCount).toBe(4);
    expect(result.scorePercent).toBe(100);
    expect(result.earnedXp).toBe(4 * 25 + 50);
  });

  test("calculates partial XP without bonus when below 100%", () => {
    const questions = generateQuizQuestions(MOCK_SIGNS, 4);
    const partialAnswers: Record<string, number> = {};
    const first = questions[0];
    if (first) {
      partialAnswers[first.id] = first.correctIndex;
    }
    const result = evaluateQuizSubmission(questions, partialAnswers);
    expect(result.correctCount).toBe(1);
    expect(result.scorePercent).toBe(25);
    expect(result.earnedXp).toBe(25);
  });
});
