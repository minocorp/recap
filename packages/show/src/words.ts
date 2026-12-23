/* What a message was for, and which words may be shown. */

export interface Kind {
  fill: string;
  ink: string;
  test: (text: string) => boolean;
}

const latin = (x: string) => /^[\x20-\x7e]*$/.test(x);
// Korean says in 32 letters what English needs about 60 for.
const short = (x: string) => x.length < (latin(x) ? 60 : 32);

// The first rule that fits wins, and long messages are never guessed to be a complaint.
export const KINDS: readonly Kind[] = [
  {
    fill: "#f23d2c",
    ink: "#ffffff",
    test: (x) =>
      /^(아니|ㄴㄴ|다시|또 |안돼|(no|nope|wrong|again|undo|revert|stop)\b(?! problem| worries))/i.test(x) ||
      (short(x) && /아니[ ,.]|말고|말라고|되돌|돌려놔|안 ?[돼되]|안 바뀌|똑같|했잖아|아까가|\b(not what|(does|did|is)n'?t work|still (broken|not|wrong)|go back|put it back|i said)\b/i.test(x)),
  },
  {
    fill: "#a9d6ff",
    ink: "#111111",
    test: (x) => (x.length <= 6 && /^(ㅇㅇ|ㄱㄱ|ㅇㅋ|응|어|네|예|좋|그래|오|굿|계속|고마|y$)/i.test(x)) || (x.length <= 16 && /^(ok|okay|yes|yep|yeah|sure|go|continue|great|good|nice|perfect|thanks|thank you|lgtm)\b/i.test(x)),
  },
  { fill: "#111111", ink: "#ffffff", test: () => true },
];
export const [, YES, ORDER] = KINDS as [Kind, Kind, Kind];
export const kindOf = (x: string): Kind => KINDS.find((k) => k.test(x)) ?? ORDER;

// Only messages made entirely of these everyday words are ever drawn as text without being picked up.
const COMMON = new Set(
  (
    "ㅇㅇ ㄱㄱ ㄴㄴ ㅇㅋ 응 어 네 예 오 굿 좋아 그래 계속 아니 왜 다시 또 안돼 안되는데 해줘 됐다 뭐 진짜 제발 빨리 그냥 커밋해줘 커밋 푸시해 배포해줘 고마워 " +
    "ok okay yes yep yeah y no nope go continue again why what please just stop undo commit push deploy it this that do fix good nice great thanks sure lgtm"
  ).split(" "),
);
export const isCommon = (x: string): boolean => {
  const words = x.toLowerCase().replace(/[?!.,~ㅋㅎㅠㅜ]/g, "").split(" ").filter(Boolean);
  return words.length > 0 && words.length <= 3 && words.every((w) => COMMON.has(w));
};

const HIDDEN = "●●●●";
/** Even a message you pick up yourself keeps keys, addresses and passwords covered. */
export const scrub = (x: string): string =>
  x
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, HIDDEN)
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s/@:]*:[^\s/@]+@\S+/gi, HIDDEN)
    .replace(/\b(sk|pk|rk|ghp|gho|ghu|ghs|ghr|github_pat|xox[a-z]|AKIA|AIza|glpat|npm|pypi|hf|eyJ)[-_A-Za-z0-9.]{8,}/g, HIDDEN)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, HIDDEN)
    .replace(/((?:password|passwd|secret|token|비밀번호|비번|api[_ -]?key)(?:은|는|이|가)?\s*(?:is\s+)?[:=]?\s*)\S+/gi, `$1${HIDDEN}`)
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, HIDDEN)
    .replace(/(\/Users\/|\/home\/|[A-Z]:\\Users\\)[^/\\\s"']+/g, "~")
    .replace(/\b(?=[A-Za-z0-9_\-+/]*\d)[A-Za-z0-9_\-+/]{28,}\b/g, HIDDEN);

/** The word said most is picked from these, so nothing private can end up on the last screen. */
export const WORDS = ["아니", "왜", "다시", "ㅇㅇ", "ㄱㄱ", "해줘", "안돼", "계속", "빨리", "제발", "커밋", "그냥", "확인", "고마워", "no", "why", "again", "yes", "ok", "please", "just", "still", "fix", "continue", "wrong", "commit", "thanks"];

/** Finds a word inside a message. "no" is not in "know", and "아니면" is not a "아니". */
export function matcher(word: string): RegExp {
  const w = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (word === "아니") return /아니(?!면|라면)/g;
  return latin(word) && /^\w.*\w$|^\w$/.test(word) ? new RegExp(`(?<![A-Za-z0-9_])${w}(?![A-Za-z0-9_])`, "gi") : new RegExp(w, "gi");
}

export const big = (n: number): string => {
  const [v, u] = n >= 9.995e11 ? [n / 1e12, "T"] : n >= 9.995e8 ? [n / 1e9, "B"] : n >= 9.995e5 ? [n / 1e6, "M"] : [n / 1e3, "K"];
  return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(".0", "")}${u}`;
};
