export const CHALLENGE_ARRAY = Object.freeze([3, 8, 12, 17, 23, 31, 38, 42, 56]);
export const CHALLENGE_TARGET = 31;
export const MAX_TURNS = 3;
export const MAX_HINTS = 2;
export const MAX_CLARIFICATIONS = 1;
export const MAX_MESSAGE_LENGTH = 1000;

export const RUN_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const RUN_CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_MOCK_RUNS = 1000;

export const WELCOME_MESSAGE =
  "Hi! I'm your learning tutor. Try solving the problem step by step. I'll guide you instead of simply giving you the answer.";

export const DEFAULT_SERVER_PORT = 5001;
export const DEFAULT_RATE_LIMIT_MAX = 30;
export const DEFAULT_AUTH_RATE_LIMIT_MAX = 15;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000;
export const GEMINI_REQUEST_TIMEOUT_MS = 25000;
export const JSON_BODY_LIMIT = '32kb';
