import { ImageResponse } from "next/og";

export const alt = "Jambh Bhakti — stream bhajans, aartis and stotras free";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Social share card (og:image + twitter:image via the file convention).
 * Rendered at build time; no external fonts or images so it stays deterministic.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background:
            "linear-gradient(135deg, #1a0f05 0%, #2a1608 55%, #3a1d08 100%)",
          color: "#fff7ed",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 26,
              background: "linear-gradient(140deg, #ff8c33, #ff6b00 55%, #c2410c)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ display: "flex", gap: 7, alignItems: "flex-end" }}>
              <div style={{ width: 9, height: 26, borderRadius: 5, background: "#fff" }} />
              <div style={{ width: 9, height: 48, borderRadius: 5, background: "#fff" }} />
              <div style={{ width: 9, height: 48, borderRadius: 5, background: "#fff" }} />
              <div style={{ width: 9, height: 26, borderRadius: 5, background: "#fff" }} />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>Jambh Bhakti</div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 600,
                letterSpacing: 6,
                textTransform: "uppercase",
                color: "#fdba74",
              }}
            >
              Devotional
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.08, letterSpacing: -2 }}>
            Bhajans, aartis and stotras
          </div>
          <div style={{ fontSize: 34, fontWeight: 500, color: "#fed7aa" }}>
            Stream free — on the web and in the app
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#fdba74" }}>
          <div>music.jambhbhakti.com</div>
          <div>Playlists · Albums · Artists</div>
        </div>
      </div>
    ),
    size,
  );
}
