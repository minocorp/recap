import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen break-keep p-6">
      <h1 className="text-[clamp(38px,6.4vw,88px)] leading-tight font-extrabold tracking-tighter">찾을 수 없어요</h1>
      <p className="mt-2 max-w-xl text-base">
        주소가 잘못됐거나, 만든 사람이 지운 페이지예요.
        <br />
        This page does not exist, or its owner deleted it.
      </p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center bg-[#111] px-5 text-base font-bold text-white">
        첫 화면으로
      </Link>
    </main>
  );
}
