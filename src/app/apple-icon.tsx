import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0E6B4E", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 11, paddingBottom: 40 }}>
        <div style={{ width: 25, height: 40, background: "#fff", borderRadius: 6 }} />
        <div style={{ width: 25, height: 68, background: "#fff", borderRadius: 6 }} />
        <div style={{ width: 25, height: 96, background: "#fff", borderRadius: 6 }} />
      </div>
    ),
    size,
  );
}
