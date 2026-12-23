// The page the collector opens. It is bundled into the collector itself, so nothing is loaded from the web.
import { mount } from "@minocorp/recap-show/show";
import type { YearRecord } from "@minocorp/recap-show";

const locale = navigator.language.toLowerCase().startsWith("ko") ? "ko" : "en";
const { record, site } = (await fetch("record.json").then((r) => r.json())) as { record: YearRecord; site: string };
await mount(document.body, { source: { kind: "mine", record }, locale, site });
