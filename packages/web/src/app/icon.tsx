import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#09090B",
          borderRadius: 7,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 3,
          padding: "6px 6px",
        }}
      >
        <div style={{ width: 5, height: 10, backgroundColor: "#E07A5F", borderRadius: 2 }} />
        <div style={{ width: 5, height: 16, backgroundColor: "#2EC4B6", borderRadius: 2 }} />
        <div style={{ width: 5, height: 20, backgroundColor: "#4D8BFF", borderRadius: 2 }} />
      </div>
    ),
    size,
  );
}
