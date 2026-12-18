"use client";

export default function PlatformGlobalErrorPage({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#F8F5EE",
          color: "#191B22",
          fontFamily: "Tahoma, Arial, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#FFFFFF",
            borderRadius: 24,
            border: "1px solid #E5DFD3",
            padding: 28,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              margin: "0 auto 14px",
              borderRadius: 16,
              background: "#182644",
              color: "#F8F5EE",
              border: "2px solid #C68B2C",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 900,
            }}
          >
            ∑
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 900, margin: "0 0 8px" }}>
            حدث خطأ غير متوقع في المنصة
          </h1>
          <p style={{ fontSize: 13, color: "#5C584F", margin: "0 0 18px", lineHeight: 1.7 }}>
            بياناتك محفوظة بأمان. اضغط لإعادة تحميل الصفحة أو الرجوع للرئيسية.
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                border: 0,
                background: "#182644",
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              إعادة المحاولة
            </button>
            <a
              href="/"
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                border: "1px solid #D9D2C5",
                background: "#F8F5EE",
                color: "#182644",
                fontWeight: 800,
                fontSize: 13,
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              الرئيسية
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
