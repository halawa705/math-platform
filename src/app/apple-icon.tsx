import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function PlatformAppleIcon() {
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
          border: "8px solid #C68B2C",
          color: "#F8F5EE",
          fontSize: 100,
          fontWeight: 900,
        }}
      >
        ∑
      </div>
    ),
    { ...size }
  );
}
