import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Three pieces, one of each colour. */
export default function Icon() {
  const box = { position: "absolute" as const };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#ffffff" }}>
        <div style={{ ...box, left: "0%", top: "0%", width: "58%", height: "62%", backgroundColor: "#f23d2c" }} />
        <div style={{ ...box, left: "58%", top: "0%", width: "42%", height: "100%", backgroundColor: "#111111" }} />
        <div style={{ ...box, left: "0%", top: "62%", width: "58%", height: "38%", backgroundColor: "#a9d6ff" }} />
      </div>
    ),
    size,
  );
}
