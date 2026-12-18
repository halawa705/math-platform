import { ImageResponse } from "next/og";

export const alt = "منصة الفارس للرياضيات — أ/ إسلام حلاوة";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function PlatformOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #101A30 0%, #182644 60%, #24375F 100%)",
          color: "#F8F5EE",
          position: "relative",
          padding: 48,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 150,
            height: 150,
            borderRadius: 36,
            background: "#101A30",
            border: "5px solid #C68B2C",
            fontSize: 88,
            fontWeight: 900,
            color: "#F8F5EE",
            marginBottom: 32,
          }}
        >
          ∑
        </div>
        <div
          style={{
            fontSize: 52,
            fontWeight: 900,
            letterSpacing: 3,
            color: "#F8F5EE",
            marginBottom: 14,
          }}
        >
          AL-FARES MATH PLATFORM
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: "#E7BA68",
            letterSpacing: 1.5,
          }}
        >
          INTERACTIVE EXAMS • BOOKLETS • GEOMETRY STUDIO
        </div>
      </div>
    ),
    { ...size }
  );
}
