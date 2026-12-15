"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary that replaces the root layout. It renders its own
 * document and cannot rely on global styles, so styling is inline.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#f4f7fb",
          color: "#17233b",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          textAlign: "center",
        }}
      >
        <title>Something went wrong | SCI4O Connect</title>
        <main style={{ maxWidth: 440 }}>
          <p
            style={{
              margin: "0 0 12px",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#b4202c",
            }}
          >
            SCI4O Connect
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: 30,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              color: "#10265c",
            }}
          >
            Something went wrong.
          </h1>
          <p style={{ margin: "0 0 28px", lineHeight: 1.7, color: "#5b687c" }}>
            The portal hit an unexpected problem. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minHeight: 48,
              padding: "0 28px",
              border: 0,
              borderRadius: 12,
              background: "#10265c",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
