import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col items-center justify-center px-5">
      <div className="max-w-sm w-full space-y-5 text-center">
        <div className="font-mono-tabular text-xs text-white/40">404</div>
        <h1 className="text-2xl font-semibold tracking-tight">리캡을 찾을 수 없습니다</h1>
        <p className="text-xs text-white/55 leading-relaxed">
          링크가 잘못되었거나 작성자가 삭제한 리캡입니다.
          <br />
          This recap doesn&apos;t exist or has been deleted.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3 text-xs">
          <Link href="/" className="px-4 py-2.5 rounded-lg bg-white text-black font-medium hover:bg-white/90">
            내 Recap 만들기
          </Link>
          <Link href="/demo/typical" className="px-4 py-2.5 rounded-lg bg-white/10 text-white hover:bg-white/15">
            예시 보기
          </Link>
        </div>
      </div>
    </div>
  );
}
