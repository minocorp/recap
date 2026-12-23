/* The page around the canvas. */
import { FONT } from "./ink";
import type { Strings } from "./strings";

export type Mode = "mine" | "demo" | "friend";

const CSS = `
.rs{position:fixed;inset:0;margin:0;overflow:hidden;background:#fff;color:#111;font-family:${FONT};-webkit-font-smoothing:antialiased;overscroll-behavior:none}
.rs *{box-sizing:border-box}
.rs button{font-family:inherit}
.rs canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:0}
.rs-top{position:absolute;inset:0 0 auto;padding:max(20px,env(safe-area-inset-top)) 24px 12px;background:#fff;pointer-events:none}
.rs-line{display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.rs-count,.rs-when{font-weight:800;letter-spacing:-.045em;line-height:1.12;font-size:clamp(38px,6.4vw,88px)}
.rs-count{font-variant-numeric:tabular-nums;white-space:nowrap}
.rs:lang(en) :is(.rs-count,.rs-when){font-size:clamp(32px,5.6vw,80px)}
.rs-when:empty,.rs-count:empty{display:none}
.rs-note{margin:8px 0 0;font-size:16px;line-height:1.5;min-height:24px;word-break:keep-all}
.rs-note.rs-first,.rs-note b{font-size:clamp(22px,2.5vw,34px);font-weight:700;letter-spacing:-.03em;line-height:1.35;text-wrap:balance}
.rs-note b{display:block;margin-bottom:4px}
.rs button{font-size:16px;font-weight:700;border:0;border-radius:0;margin:0;min-height:44px;cursor:pointer;pointer-events:auto;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
.rs-foot{position:absolute;inset:auto 0 0;padding:0 24px max(16px,env(safe-area-inset-bottom));display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:72px;pointer-events:none}
.rs-said{flex:1 1 auto;min-width:0;font-size:16px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rs-acts{display:flex;gap:8px;flex:none}
.rs .rs-quiet{background:none;color:inherit;padding:0 8px;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}
.rs .rs-go{background:#111;color:#fff;padding:0 18px;text-decoration:none}
.rs-share{position:absolute;inset:auto 0 0;padding:14px max(20px,5vw) max(20px,env(safe-area-inset-bottom));display:flex;justify-content:space-between;align-items:center;gap:14px 28px}
.rs-share p:empty{display:none}
.rs-share p{margin:0;font-size:15px;line-height:1.5;max-width:36em;word-break:keep-all}
.rs-share div{display:flex;gap:8px;flex:none;margin-left:auto}
.rs :focus-visible{outline:3px solid #111;outline-offset:2px}
.rs canvas:focus-visible{outline:0}
.rs [hidden]{display:none!important}
@media(max-width:699px){
.rs-share{flex-direction:column;align-items:stretch}.rs-share div{margin:0}.rs-share div>*{flex:1 1 auto;padding:0 8px}
.rs-said{position:absolute;inset:auto 0 100%;padding:10px 24px;background:#fff}.rs-said:empty{display:none}
.rs-acts{flex:1;justify-content:space-between}.rs-acts :first-child:last-child{margin-left:auto}
}`;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, props: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] => {
  const el = Object.assign(document.createElement(tag), props);
  if (name) el.className = name;
  return el;
};

export function buildPage(root: HTMLElement, s: Strings, mode: Mode) {
  const button = (name: string, text: string, hidden = true) => make("button", name, { type: "button", textContent: text, hidden });
  const el = {
    canvas: make("canvas", "", { tabIndex: 0 }),
    top: make("header", "rs-top"),
    when: make("div", "rs-when"),
    count: make("div", "rs-count"),
    note: make("p", "rs-note", { ariaLive: "polite" }),
    foot: make("footer", "rs-foot"),
    said: make("div", "rs-said"),
    mine: button("rs-quiet", s.mine, mode !== "demo"),
    next: button("rs-go", s.next),
    share: make("section", "rs-share", { hidden: true }),
    again: button("rs-quiet", s.again, mode === "friend"),
    save: button(mode === "mine" ? "rs-go" : "rs-quiet", s.save, mode === "friend"),
    copy: button("rs-go", s.copy, mode !== "mine"),
    mineToo: button("rs-go", s.mine, mode === "mine"),
  };
  el.canvas.setAttribute("role", "img");
  el.canvas.ariaLabel = s.canvas;
  const line = make("div", "rs-line");
  line.append(el.when, el.count);
  el.top.append(line, el.note);
  const acts = make("div", "rs-acts");
  acts.append(el.mine, el.next);
  el.foot.append(el.said, acts);
  const doing = make("div", "");
  doing.append(el.again, el.save, el.copy, el.mineToo);
  el.share.append(make("p", "", { textContent: mode === "demo" ? s.demoNote : mode === "mine" ? s.shareNote : "" }), doing);
  root.classList.add("rs");
  root.replaceChildren(make("style", "", { textContent: CSS }), el.canvas, el.top, el.foot, el.share);
  return el;
}
export type Page = ReturnType<typeof buildPage>;
