"use client";

/**
 * Last-resort fallback when the root layout itself fails: no translations, styles or fonts are
 * available here, so it is self-contained and bilingual (Persian first, the Iran edition's language).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest ?? "") : "";
  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          fontFamily: "Tahoma, system-ui, sans-serif",
          background: "#F5F7FB",
          color: "#0F1F3D",
        }}
      >
        <title>خطا | Error</title>
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>مشکلی پیش آمد</h1>
          <p style={{ margin: "0 0 4px", opacity: 0.75 }}>لطفاً دوباره تلاش کنید.</p>
          <p dir="ltr" style={{ margin: "0 0 20px", opacity: 0.6, fontSize: 14 }}>
            Something went wrong. Please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "#1E3A8A",
              color: "#fff",
              border: 0,
              borderRadius: 10,
              padding: "10px 22px",
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            تلاش دوباره · Retry
          </button>
          {digest ? (
            <p dir="ltr" style={{ marginTop: 20, fontSize: 12, opacity: 0.5 }}>
              {digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
