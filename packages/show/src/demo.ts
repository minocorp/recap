import type { Locale } from "./strings";
import type { YearRecord } from "./types";

// Invented messages for the example. Weights decide how often each one shows up.
type Line = [weight: number, text: string];
const KO: Line[] = [
  [70, "ㅇㅇ"], [38, "응"], [30, "ㄱㄱ"], [22, "계속"], [16, "해줘"], [14, "좋아"], [12, "ㄴㄴ"], [11, "커밋해줘"], [10, "됐다"], [9, "오"],
  [18, "아니"], [10, "아니 그거 말고"], [9, "다시"], [8, "아니 왜"], [7, "안되는데"], [7, "또 안돼"], [6, "원래대로 돌려놔"], [6, "아니 되돌려줘"],
  [5, "왜 안돼?"], [5, "왜?"], [5, "이거 왜 이래"], [4, "진짜 고친거 맞아?"], [4, "테스트는 돌려봤어?"], [4, "이게 최선이야?"], [3, "뭐가 바뀐거야"],
  [4, "배포해줘"], [4, "푸시해"], [3, "에러 났어"], [3, "똑같은데?"], [3, "안 바뀌었는데"], [3, "캐시 때문인가"], [3, "너가 해"], [3, "알아서 해줘"],
  [2, "버튼 조금만 더 위로"], [2, "아니 너무 위로 갔어"], [2, "2px만 내려줘"], [2, "아까가 나았다"], [2, "로그 찍어봐"], [2, "일단 되게만 해줘"],
  [2, "타입 에러 다 고쳐줘 any 쓰지 말고"], [2, "any 쓰지 말라고"], [2, "주석 지워줘"], [2, "이모지 넣지 마"], [2, "README 업데이트해줘"],
  [1, "로그인하고 새로고침하면 로그아웃되는데 세션이 어디서 날아가는지 찾아줘"], [1, "어제 하던거 이어서 하자 어디까지 했는지 기억나?"],
  [1, "모바일에서 메뉴가 안 닫혀. 사파리에서만 그래"], [1, "결제 웹훅이 두 번 들어오는 것 같은데 멱등키 확인해줘"], [1, "이 함수 이름이 마음에 안 들어 다른 거 다섯 개만"],
  [1, "일단 고치지 말고 원인만 알려줘"], [1, "원인만 알려달라고 했잖아"], [1, "도커 빌드가 12분 걸리는데 어디가 느린지 봐줘"], [1, "내일 발표인데 데모 데이터 좀 그럴듯하게 만들어줘"],
  [1, "검색창에 한글 치면 마지막 글자가 두 번 들어가"], [1, "마이그레이션 돌리기 전에 백업부터 해줘. 지난번처럼 하지 말고"], [1, "이 정규식 설명해줘 내가 짠 건데 모르겠어"],
  [1, "느려. 목록 천 개 넘어가면 스크롤이 끊겨"], [1, "다크모드에서 글자가 안 보여"], [1, "의존성 업데이트하고 깨지는 거 있으면 알려줘"], [1, "그냥 처음부터 다시 짜자"],
  [1, "사용자가 탈퇴했는데 메일이 계속 간대. 어느 배치에서 보내는지 추적해서 막아줘. 이미 큐에 들어간 것도 같이 지워야 하고 다른 사용자한테 영향 가면 안 돼"],
  [1, "아래 에러 로그 보고 원인 찾아줘. 새벽 3시부터 5분마다 나고 있고 배포한 건 없어. 디비 커넥션이 의심되는데 확실하지 않아서 추측 말고 근거를 보여줘"],
  [1, "살려줘"], [1, "고마워"], [1, "오 된다"], [1, "미쳤다"], [1, "자고 올게 끝내놔"], [1, "퇴근하고 싶다"],
];

const EN: Line[] = [
  [70, "yes"], [38, "ok"], [30, "go"], [22, "continue"], [16, "do it"], [14, "nice"], [12, "nope"], [11, "commit"], [10, "good"], [9, "push it"],
  [18, "no"], [10, "no not that one"], [9, "again"], [8, "no why"], [7, "still broken"], [7, "wrong"], [6, "put it back"], [6, "no, undo that"],
  [5, "why?"], [5, "why does it do that"], [4, "did you actually fix it?"], [4, "did you run the tests?"], [4, "is this really the best you can do?"], [3, "what changed?"],
  [4, "deploy it"], [3, "it crashed"], [3, "looks the same to me"], [3, "it did not change"], [3, "maybe it's the cache"], [3, "you do it"], [3, "just make it work"],
  [2, "move the button up a bit"], [2, "no, too far up"], [2, "2px down"], [2, "it was better before"], [2, "add some logs"], [2, "please"],
  [2, "fix all the type errors, no any"], [2, "I said no any"], [2, "remove the comments"], [2, "no emoji"], [2, "update the README"],
  [1, "I get logged out when I refresh after signing in, find where the session goes missing"], [1, "let's pick up where we left off yesterday, do you remember where that was?"],
  [1, "the menu won't close on mobile, only in Safari"], [1, "I think the payment webhook arrives twice, check the idempotency key"], [1, "I don't like this function name, give me five others"],
  [1, "don't fix it yet, just tell me the cause"], [1, "I said just tell me the cause"], [1, "the docker build takes 12 minutes, find out which step is slow"], [1, "I'm presenting tomorrow, make the demo data look believable"],
  [1, "back everything up before you run the migration this time"], [1, "explain this regex, I wrote it and I have no idea"], [1, "scrolling stutters once the list passes a thousand items"],
  [1, "text is invisible in dark mode"], [1, "update the dependencies and tell me what breaks"], [1, "just start over from scratch"],
  [1, "users who deleted their account still get emails, trace which job sends them and stop it, clear what is already queued, and do not touch anyone else"],
  [1, "read the error log below and find the cause, it has fired every 5 minutes since 3am and nothing was deployed, do not guess, show me evidence"],
  [1, "help"], [1, "thanks"], [1, "oh it works"], [1, "going to bed, finish it"], [1, "I want to go home"],
];

// Invented folders, each with the months it was worked on.
const FOLDERS: Array<[name: string, first: number, last: number, weight: number]> = [["portfolio", 0, 1, 5], ["todo-bot", 1, 3, 9], ["payments", 2, 6, 16], ["crawler", 3, 4, 5], ["ledger-app", 5, 9, 22], ["weather-widget", 6, 7, 4], ["admin", 7, 10, 14], ["blog", 0, 11, 6], ["recap", 10, 11, 15]];

export function demo(locale: Locale = "ko", count = 1800, year = 2026): YearRecord {
  const LINES = locale === "ko" ? KO : EN;
  let s = 20260101;
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const pick = <T>(list: T[], weight: (x: T) => number): T => {
    let r = rnd() * list.reduce((a, x) => a + weight(x), 0);
    return list.find((x) => (r -= weight(x)) < 0) ?? list[0];
  };
  const at = (m: number, d: number, h: number, min: number) => new Date(year, m, d, h, min, Math.floor(rnd() * 60)).getTime();
  // A year with a slow start, a crunch in June and a busier autumn.
  const months = [3, 4, 6, 5, 8, 13, 7, 4, 9, 14, 16, 10].map((w, m): [number, number] => [m, w]);
  const rows: YearRecord["rows"] = [];
  for (let i = 0; i < count; i++) {
    const m = pick(months, ([, w]) => w)[0];
    const open = FOLDERS.filter(([, a, b]) => m >= a && m <= b);
    rows.push([at(m, 1 + Math.floor(rnd() * (m === 11 ? 22 : 28)), 9 + Math.floor(rnd() * 14), Math.floor(rnd() * 60)), pick(LINES, ([w]) => w)[1], pick(open, (f) => f[3])[0]]);
  }
  // One long day in November, from a morning start until well past midnight.
  for (let i = 0; i < Math.min(118, count / 10); i++) {
    const min = i === 0 ? 0 : Math.floor(18.4 * 60 * Math.pow(rnd(), 0.8));
    rows[i * 3 + 1] = [at(10, 14, 9, 12 + min), pick(LINES, ([w]) => w)[1], rnd() < 0.72 ? "ledger-app" : pick(FOLDERS.slice(6), () => 1)[0]];
  }
  rows.sort((a, b) => a[0] - b[0]);
  rows[0][1] = locale === "ko" ? "안녕 너 코드 짤 수 있어?" : "hi, can you write code?";
  // Most messages set off a little work. A few set off hours of it.
  const spent: Record<number, [number, number]> = {};
  let total = 0;
  for (const [t] of rows) {
    const n = Math.round(1.1e5 * Math.pow(1 - rnd(), -1.12));
    spent[t] = [Math.min(n, 6e8), Math.min(9, n / 3e7) * 36e5 + 6e4];
  }
  const yes = rows.filter(([, x]) => x === LINES[0][1]);
  if (yes.length) spent[yes[Math.floor(yes.length * 0.7)][0]] = [2.14e8, 4.7 * 36e5];
  for (const [n] of Object.values(spent)) total += n;
  return { year, rows, tokens: { total, reread: total * 0.95, from: rows[0][0], to: rows[rows.length - 1][0], spent } };
}
