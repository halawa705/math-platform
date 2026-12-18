import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function PlatformWebIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#182644",
          borderRadius: 40,
          border: "8px solid #C68B2C",
          color: "#F8F5EE",
          fontSize: 108,
          fontWeight: 900,
        }}
      >
        ∑
      </div>
    ),
    { ...size }
  );
}
