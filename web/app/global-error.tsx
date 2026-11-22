"use client";

/**
 * Global error boundary — replaces the ROOT layout when it fails, so it
 * ships its own <html>/<body> and self-contained styles (no globals.css
 * guarantee at this level).
 */

export default function GlobalError({
  error,
  reset,
}: {
  error: (Error & { digest?: string }) | { message?: string; digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#0B0B0C",
          color: "#F5F5F5",
          fontFamily:
            'Inter, "Noto Sans Devanagari", ui-sans-serif, system-ui, sans-serif',
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        <div style={{ maxWidth: 440 }}>
          <p
            style={{
              fontSize: 11,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#FF6A3D",
              fontWeight: 700,
              margin: 0,
            }}
          >
            Jambh Bhakti
          </p>
          <h1
            style={{
              fontSize: 32,
              lineHeight: 1.1,
              margin: "16px 0 12px",
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            The app hit a dead end
          </h1>
          <p
            style={{
              margin: "0 0 24px",
              color: "#9A9AA0",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            {error?.message ||
              "An unexpected error brought this page down. Reloading usually fixes it."}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              height: 44,
              padding: "0 24px",
              borderRadius: 999,
              border: "none",
              background: "#FF6A3D",
              color: "#0B0B0C",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
