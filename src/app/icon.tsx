import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0E6B4E", borderRadius: 14, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 4, paddingBottom: 14 }}>
        <div style={{ width: 9, height: 14, background: "#fff", borderRadius: 2 }} />
        <div style={{ width: 9, height: 24, background: "#fff", borderRadius: 2 }} />
        <div style={{ width: 9, height: 34, background: "#fff", borderRadius: 2 }} />
      </div>
    ),
    size,
  );
}
