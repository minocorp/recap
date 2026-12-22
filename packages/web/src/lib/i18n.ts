import type { Locale } from "@minocorp/recap-schema";

export const UI_COPY: Record<
  Locale,
  {
    navStory: string;
    navReport: string;
    navShare: string;
    visibility: string;
    visCost: string;
    visFocus: string;
    visHours: string;
    totalTokens: string;
    tokensWithAi: string;
    activeDays: string;
    apiValue: string;
    cacheSaved: string;
    peakDay: string;
    peakHour: string;
    longestStreak: string;
    sessions: string;
    topModel: string;
    primaryModelSub: (share: number) => string;
    zoomedSpanLabel: string;
    monthlyShiftLabel: string;
    monthlyVolumeLabel: string;
    workPattern: string;
    focusAreas: string;
    summaryCard: string;
    exportCta: string;
    openShareStudio: string;
    openFullReport: string;
    hoverHint: string;
    noActivity: string;
    agents: string;
    models: string;
    shareTitle: string;
    shareDesc: string;
    formatLabel: string;
    backgroundLabel: string;
    stickerInkLabel: string;
    photoLabel: string;
    choosePhoto: string;
    downloadStoryPng: string;
    copyLink: string;
    copiedLink: string;
    downloadedPng: string;
    feedCarouselTitle: string;
    downloadFrame: string;
    landingHeadline1: string;
    landingHeadline2: string;
    landingSub: string;
    landingPromptLabel: string;
    landingCopy: string;
    landingCopied: string;
    landingDemo: string;
    landingLocalJson: string;
    landingDropHint: string;
    landingPrivacy: string;
    landingInvalidJson: string;
  }
> = {
  ko: {
    navStory: "Story",
    navReport: "Full Report",
    navShare: "Share PNG",
    visibility: "공개 범위",
    visCost: "API 환산 금액",
    visFocus: "작업 영역",
    visHours: "활동 시간대",
    totalTokens: "총 토큰",
    tokensWithAi: "AI와 오간 토큰",
    activeDays: "활동일",
    apiValue: "API 정가 환산",
    cacheSaved: "캐시 절약",
    peakDay: "피크 데이",
    peakHour: "피크 시간",
    longestStreak: "최장 연속",
    sessions: "세션 수",
    topModel: "주력 모델",
    primaryModelSub: (share) => `가장 많이 사용한 모델 (${share}%)`,
    zoomedSpanLabel: "활동 기간 자동 확대",
    monthlyShiftLabel: "월별 에이전트 변화",
    monthlyVolumeLabel: "월별 사용 추이",
    workPattern: "작업 패턴 요약",
    focusAreas: "주요 작업 영역",
    summaryCard: "한 장 요약",
    exportCta: "인스타 PNG / 투명 스티커 / 사진 합성 →",
    openShareStudio: "인스타 공유 스튜디오 →",
    openFullReport: "전체 스크롤 리포트",
    hoverHint: "막대 위에 마우스를 올리면 기간별 상세 수치를 볼 수 있습니다.",
    noActivity: "활동 없음",
    agents: "에이전트",
    models: "모델",
    shareTitle: "Instagram Share Studio",
    shareDesc:
      "상단 공개 범위 토글이 저장 이미지에 즉시 반영됩니다. 포스터, Strava식 투명 스티커, 내 사진 위 오버레이까지 1080×1920 PNG로 바로 저장합니다.",
    formatLabel: "포맷",
    backgroundLabel: "배경",
    stickerInkLabel: "스티커 색상",
    photoLabel: "내 사진 선택 (서버로 전송되지 않음)",
    choosePhoto: "사진 불러오기",
    downloadStoryPng: "1080×1920 PNG 저장",
    copyLink: "공유 링크 복사",
    copiedLink: "공유 링크가 복사되었습니다",
    downloadedPng: "1080×1920 PNG가 저장되었습니다",
    feedCarouselTitle: "Instagram 피드 캐러셀 (4:5 / 1080×1350)",
    downloadFrame: "저장",
    landingHeadline1: "AI와 보낸 한 해를",
    landingHeadline2: "한눈에 읽히는 기록으로.",
    landingSub:
      "사용자 로컬의 AI 에이전트가 실제 토큰·세션·시간 로그를 집계하고, 1년의 변화를 인스타 스토리와 인터랙티브 리포트로 정리합니다.",
    landingPromptLabel: "사용 중인 에이전트에게 그대로 붙여넣기",
    landingCopy: "복사",
    landingCopied: "복사됨",
    landingDemo: "샘플 리포트 보기",
    landingLocalJson: "로컬 recap.json 열기",
    landingDropHint: "또는 recap.json 파일을 여기에 드래그하면 서버 전송 없이 바로 미리봅니다",
    landingPrivacy: "원문 대화, 소스 코드, API 키는 기기 밖으로 전송되지 않습니다.",
    landingInvalidJson: "유효한 Recap 1.0 JSON 파일이 아닙니다.",
  },
  en: {
    navStory: "Story",
    navReport: "Full Report",
    navShare: "Share PNG",
    visibility: "Visibility",
    visCost: "API cost",
    visFocus: "Focus areas",
    visHours: "Active hours",
    totalTokens: "Total tokens",
    tokensWithAi: "Tokens exchanged with AI",
    activeDays: "Active days",
    apiValue: "API equivalent",
    cacheSaved: "Cache saved",
    peakDay: "Peak day",
    peakHour: "Peak hour",
    longestStreak: "Longest streak",
    sessions: "Sessions",
    topModel: "Top model",
    primaryModelSub: (share) => `Primary model (${share}%)`,
    zoomedSpanLabel: "Zoomed to active span",
    monthlyShiftLabel: "Monthly agent shift",
    monthlyVolumeLabel: "Monthly volume",
    workPattern: "Work pattern",
    focusAreas: "Primary focus areas",
    summaryCard: "Summary card",
    exportCta: "Export PNG / Sticker / Photo Overlay →",
    openShareStudio: "Instagram Share Studio →",
    openFullReport: "Full Scroll Report",
    hoverHint: "Hover any bar to inspect the per-agent breakdown.",
    noActivity: "No activity",
    agents: "Agents",
    models: "Models",
    shareTitle: "Instagram Share Studio",
    shareDesc:
      "Visibility toggles above update exports in real time. Download crisp 1080×1920 posters, transparent stickers, or local photo overlays.",
    formatLabel: "Format",
    backgroundLabel: "Background",
    stickerInkLabel: "Sticker ink",
    photoLabel: "Choose your photo (stays local in browser)",
    choosePhoto: "Select photo",
    downloadStoryPng: "Download 1080×1920 PNG",
    copyLink: "Copy share link",
    copiedLink: "Share link copied",
    downloadedPng: "Downloaded 1080×1920 PNG",
    feedCarouselTitle: "Instagram Feed Carousel (4:5 / 1080×1350)",
    downloadFrame: "Save",
    landingHeadline1: "Your year with AI,",
    landingHeadline2: "compiled clearly.",
    landingSub:
      "Your local AI agent aggregates real token, session, and time logs into a clean interactive report and Instagram-ready share cards.",
    landingPromptLabel: "Paste this line into your AI agent",
    landingCopy: "Copy",
    landingCopied: "Copied",
    landingDemo: "Explore Sample Report",
    landingLocalJson: "Open local recap.json",
    landingDropHint: "Or drop a recap.json file anywhere here for offline browser preview",
    landingPrivacy: "Raw transcripts, source code, and secrets never leave your machine.",
    landingInvalidJson: "Not a valid Recap 1.0 JSON file.",
  },
};
