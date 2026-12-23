"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@minocorp/recap-show";
import type { Source } from "@minocorp/recap-show/show";
import { GetMine } from "./get-mine";

function useShow(locale: Locale, source: () => Source, onMine?: () => void) {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef({ source, onMine });
  latest.current = { source, onMine };

  useEffect(() => {
    const parent = root.current;
    if (!parent) return;
    // React leaves this element alone, so the show can own everything inside it.
    const stage = parent.appendChild(document.createElement("div"));
    let gone = false;
    let end = () => {};
    void import("@minocorp/recap-show/show")
      .then(({ mount }) => (gone ? null : mount(stage, { source: latest.current.source(), locale, site: location.origin, onMine: () => latest.current.onMine?.() })))
      .then((stop) => {
        if (!stop) return;
        if (gone) stop();
        else {
          end = stop;
          setReady(true);
        }
      });
    return () => {
      gone = true;
      end();
      stage.remove();
    };
  }, [locale]);
  return { root, ready };
}

export function DemoShow({ locale, origin, lead, about }: { locale: Locale; origin: string; lead: string; about: string }) {
  const [asking, setAsking] = useState(false);
  const { root, ready } = useShow(locale, () => ({ kind: "demo" }), () => setAsking(true));
  return (
    <>
      {/* Read before the show has loaded, and by search engines */}
      <main lang={locale} className={ready ? "sr-only" : "p-6 text-[28px] leading-tight font-bold tracking-tight"}>
        <h1>{lead}</h1>
        <p className={ready ? "" : "mt-3 max-w-xl text-base font-normal tracking-normal leading-normal"}>{about}</p>
      </main>
      <div ref={root} />
      <GetMine open={asking} onClose={() => setAsking(false)} origin={origin} locale={locale} />
    </>
  );
}

export function FriendShow({ locale, origin }: { locale: Locale; origin: string }) {
  const [asking, setAsking] = useState(false);
  const { root } = useShow(locale, () => ({ kind: "friend", code: location.hash.slice(1) }), () => setAsking(true));
  return (
    <>
      <div ref={root} />
      <GetMine open={asking} onClose={() => setAsking(false)} origin={origin} locale={locale} />
    </>
  );
}
