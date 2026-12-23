"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen break-keep p-6">
      <h1 className="text-[clamp(38px,6.4vw,88px)] leading-tight font-extrabold tracking-tighter">열지 못했어요</h1>
      <p className="mt-2 max-w-xl text-base">
        잠시 뒤에 다시 시도해주세요.
        <br />
        Something went wrong. Please try again in a moment.
      </p>
      <button type="button" onClick={reset} className="mt-6 min-h-11 cursor-pointer bg-[#111] px-5 text-base font-bold text-white">
        다시 시도
      </button>
    </main>
  );
}
