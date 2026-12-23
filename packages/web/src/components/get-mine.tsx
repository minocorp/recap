"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@minocorp/recap-show";

const TEXT = {
  ko: {
    title: "내 걸로 보기",
    how: "컴퓨터 터미널에 붙여넣으세요. 기록을 읽고 바로 열어줘요.",
    agent: "에이전트에게 시켜도 돼요.",
    ask: (skill: string) => `${skill} 읽고 내 올해 결산 열어줘`,
    safe: "내 말은 어디에도 올라가지 않아요. 내 컴퓨터에서만 읽고, 내 컴퓨터에서만 열려요.",
    reads: "Claude Code, Codex, Cursor, Gemini CLI, Antigravity, OpenCode 기록을 읽어요. Node.js 20 이상이 필요해요.",
    phone: "휴대폰에는 기록이 없어서 컴퓨터에서 열어야 해요.",
    copy: "복사",
    copied: "복사했어요",
    failed: "직접 복사해주세요",
    close: "닫기",
  },
  en: {
    title: "See mine",
    how: "Paste this into a terminal on your computer. It reads your logs and opens your year.",
    agent: "Or ask your agent.",
    ask: (skill: string) => `Read ${skill} and open my year`,
    safe: "Nothing you said is uploaded. It is read on your computer and opens only there.",
    reads: "Reads Claude Code, Codex, Cursor, Gemini CLI, Antigravity and OpenCode logs. Needs Node.js 20 or later.",
    phone: "Your logs are on your computer, so open this there.",
    copy: "Copy",
    copied: "Copied",
    failed: "Please copy it yourself",
    close: "Close",
  },
};

function Command({ text, label, t }: { text: string; label: string; t: (typeof TEXT)["ko"] }) {
  const [state, setState] = useState<"copy" | "copied" | "failed">("copy");
  const copy = async () => {
    setState(await navigator.clipboard.writeText(text).then(() => "copied" as const, () => "failed" as const));
    setTimeout(() => setState("copy"), 1800);
  };
  return (
    <div className="mt-3 flex flex-col sm:flex-row">
      <code aria-label={label} className="min-w-0 flex-1 bg-[#f1f1f1] px-4 py-3 text-[15px] leading-relaxed wrap-anywhere select-all">
        {text}
      </code>
      <button type="button" onClick={copy} className="min-h-11 shrink-0 cursor-pointer bg-[#111] px-5 text-base font-bold text-white sm:min-w-28" aria-live="polite">
        {t[state]}
      </button>
    </div>
  );
}

export function GetMine({ open, onClose, origin, locale }: { open: boolean; onClose: () => void; origin: string; locale: Locale }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = TEXT[locale];
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      lang={locale}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="get-mine"
      className="m-auto w-[min(680px,calc(100vw-32px))] bg-white p-0 text-[#111] backdrop:bg-black/50"
    >
      <div className="p-6 break-keep sm:p-8">
        <h2 id="get-mine" className="text-[32px] leading-tight font-extrabold tracking-tight">
          {t.title}
        </h2>
        <p className="mt-2 text-base font-bold sm:hidden">{t.phone}</p>
        <p className="mt-4 text-base">{t.how}</p>
        <Command t={t} label={t.how} text={`curl -fsSL ${origin}/cli.mjs -o recap.mjs && node recap.mjs`} />
        <p className="mt-6 text-base">{t.agent}</p>
        <Command t={t} label={t.agent} text={t.ask(`${origin}/SKILL.md`)} />
        <p className="mt-6 text-base font-bold">{t.safe}</p>
        <p className="mt-1 text-[15px] text-[#555]">{t.reads}</p>
        <button type="button" onClick={onClose} className="mt-5 min-h-11 cursor-pointer text-base font-bold underline underline-offset-4">
          {t.close}
        </button>
      </div>
    </dialog>
  );
}
