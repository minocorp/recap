"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col items-center justify-center px-5">
      <div className="max-w-sm w-full space-y-5 text-center">
        <div className="font-mono-tabular text-xs text-white/40">ERROR</div>
        <h1 className="text-2xl font-semibold tracking-tight">잠시 문제가 생겼습니다</h1>
        <p className="text-xs text-white/55 leading-relaxed">
          리캡을 불러오는 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3 text-xs">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2.5 rounded-lg bg-white text-black font-medium border-0 cursor-pointer hover:bg-white/90"
          >
            다시 시도
          </button>
          <Link href="/" className="px-4 py-2.5 rounded-lg bg-white/10 text-white hover:bg-white/15">
            홈으로
          </Link>
        </div>
      </div>
    </div>
  );
}
