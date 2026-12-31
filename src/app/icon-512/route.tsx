import { ImageResponse } from "next/og";

export async function GET() {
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
          borderRadius: 104,
          border: "20px solid #C68B2C",
          color: "#F8F4EC",
          fontSize: 288,
          fontWeight: 900,
        }}
      >
        ∑
      </div>
    ),
    { width: 512, height: 512 }
  );
}
