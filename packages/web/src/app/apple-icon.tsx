import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#09090B",
          borderRadius: 36,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 16,
          padding: "36px 34px",
        }}
      >
        <div style={{ width: 28, height: 54, backgroundColor: "#E07A5F", borderRadius: 8 }} />
        <div style={{ width: 28, height: 84, backgroundColor: "#2EC4B6", borderRadius: 8 }} />
        <div style={{ width: 28, height: 108, backgroundColor: "#4D8BFF", borderRadius: 8 }} />
      </div>
    ),
    size,
  );
}
