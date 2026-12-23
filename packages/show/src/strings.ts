export type Locale = "ko" | "en";

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

const ko = {
  num: (n: number) => n.toLocaleString("ko-KR"),
  day: (d: Date) => d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" }),
  range: (a: string, b: string) => (a === b ? a : `${a}–${b}`),
  clock: (d: Date) => d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }),
  month: (m: number) => `${m + 1}월`,
  monthShort: (m: number) => `${m + 1}`,
  lasted: (ms: number) => {
    const m = Math.max(1, Math.round(ms / 6e4));
    const h = Math.floor(m / 60);
    return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`;
  },

  canvas: "올해 AI에게 한 말이 쌓이는 화면",
  piece: (every: number) => `조각 하나가 AI에게 한 말 ${every > 1 ? `${every}마디` : "한마디"}예요.`,
  example: "지어낸 예시예요.",
  empty: "아직 기록이 거의 없어요. AI와 조금 더 이야기한 뒤에 다시 열어보세요.",
  noGraphics: "이 브라우저에서는 열 수 없어요. 최신 버전으로 업데이트하거나 다른 브라우저에서 열어보세요.",
  next: "다음",

  spend: (year: boolean): string => (year ? "올해 쓴 토큰" : "쓴 토큰"),
  bestSpend: (word: string, tokens: string, took: string) => `"${word}" 한마디에 ${tokens} 토큰, ${took}.`,
  topSpend: (tokens: string) => `제일 큰 한마디가 ${tokens} 토큰을 썼어요.`,
  countedFor: (days: string) => `${days}에 쓴 양이에요. `,
  tapPiece: "조각을 누르면 무슨 말이었는지 보여요.",
  unmatched: "연결 안 됨",
  unmatchedLead: (tokens: string) => `${tokens} 토큰은 어느 말에서 나왔는지 몰라요.`,
  oneSpend: (tokens: string, took: string) => `이 한마디에 ${tokens} 토큰, ${took}.`,

  folders: (year: boolean): string => (year ? "올해 한 일" : "한 일"),
  folderCount: (n: number) => `${n.toLocaleString("ko-KR")}개`,
  messages: (n: number) => `${n.toLocaleString("ko-KR")}마디`,
  topFolder: (name: string, n: number) => `${name}에서 ${n.toLocaleString("ko-KR")}마디, 제일 많이 했어요.`,
  moreFolders: (shown: number) => `많이 말한 ${shown}개만 보여요.`,

  dayLead: (from: string, to: string, nextDay: boolean) => `${from}에 시작해서 ${nextDay ? "다음 날 " : ""}${to}에 끝났어요.`,
  dayRest: (year: boolean) => `${year ? "올해" : "기록에서"} 제일 많이 말한 날이에요.`,

  poster: (year: number) => `${year} AI 결산`,
  posterAlt: (year: number, total: string, tokens: string) => `${year} AI 결산. ${tokens ? `쓴 토큰 ${tokens}, ` : ""}한 말 ${total}마디`,
  posterTokens: (days: string) => (days ? `쓴 토큰 (${days})` : "올해 쓴 토큰"),
  posterMessages: (days: string) => (days ? `한 말 (${days})` : "올해 한 말"),
  posterTotal: "한 말",
  posterWord: "제일 많이 한 말",
  posterWordValue: (word: string, n: number) => `"${word}" ${n.toLocaleString("ko-KR")}번`,
  posterDay: "제일 많이 말한 날",

  shareNote: "링크와 이미지에는 이 화면의 숫자만 담겨요.",
  demoNote: "지어낸 예시예요. 내 기록은 내 컴퓨터에서만 열려요.",
  again: "처음부터",
  save: "이미지 저장",
  copy: "링크 복사",
  copied: "복사했어요",
  copyFailed: "복사하지 못했어요",
  mine: "내 걸로 보기",
  badLink: "링크가 잘려서 열 수 없어요. 보낸 사람에게 다시 받아주세요.",
};

export type Strings = typeof ko;

const en: Strings = {
  num: (n) => n.toLocaleString("en-US"),
  day: (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  range: (a, b) => (a === b ? a : `${a} – ${b}`),
  clock: (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  month: (m) => new Date(2026, m, 1).toLocaleDateString("en-US", { month: "short" }),
  monthShort: (m) => "JFMAMJJASOND"[m] ?? "",
  lasted: (ms) => {
    const m = Math.max(1, Math.round(ms / 6e4));
    const h = Math.floor(m / 60);
    return h ? `${h}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`;
  },

  canvas: "Everything you said to AI this year, piling up",
  piece: (every) => `Each piece is ${every > 1 ? `${every} messages` : "one message"} you sent to AI.`,
  example: "This example is made up.",
  empty: "There is almost nothing in your logs yet. Talk to your AI a little more, then open this again.",
  noGraphics: "This browser cannot open this page. Update it, or try another browser.",
  next: "Next",

  spend: (year) => (year ? "Tokens this year" : "Tokens"),
  bestSpend: (word, tokens, took) => `One "${word}" used ${tokens} tokens over ${took}.`,
  topSpend: (tokens) => `Your biggest message used ${tokens} tokens.`,
  countedFor: (days) => `Counted for ${days}. `,
  tapPiece: "Tap a piece to see what it said.",
  unmatched: "Unmatched",
  unmatchedLead: (tokens) => `${tokens} tokens could not be matched to a message.`,
  oneSpend: (tokens, took) => `This one used ${tokens} tokens over ${took}.`,

  folders: () => "What you did",
  folderCount: (n) => many(n, "folder"),
  messages: (n) => many(n, "message"),
  topFolder: (name, n) => `Mostly ${name}, with ${many(n, "message")}.`,
  moreFolders: (shown) => `Showing the top ${shown}.`,

  dayLead: (from, to, nextDay) => `You started at ${from} and stopped at ${to}${nextDay ? " the next day" : ""}.`,
  dayRest: (year) => `Your busiest day ${year ? "of the year" : "in these logs"}.`,

  poster: (year) => `My ${year} with AI`,
  posterAlt: (year, total, tokens) => `My ${year} with AI. ${tokens ? `${tokens} tokens, ` : ""}${total} messages`,
  posterTokens: (days) => (days ? `tokens (${days})` : "tokens this year"),
  posterMessages: (days) => (days ? `messages (${days})` : "messages this year"),
  posterTotal: "Messages",
  posterWord: "Most said",
  posterWordValue: (word, n) => `"${word}" ${n.toLocaleString("en-US")}×`,
  posterDay: "Busiest day",

  shareNote: "The link and the image hold only the numbers on this screen.",
  demoNote: "This is a made-up example. Your own logs only ever open on your computer.",
  again: "Start over",
  save: "Save image",
  copy: "Copy link",
  copied: "Copied",
  copyFailed: "Could not copy",
  mine: "See mine",
  badLink: "This link was cut off, so it cannot be opened. Ask your friend to send it again.",
};

export const strings = (locale: Locale): Strings => (locale === "ko" ? ko : en);
