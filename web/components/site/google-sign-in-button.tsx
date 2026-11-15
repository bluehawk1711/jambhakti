"use client";

/**
 * Google Identity Services button for the listener auth modal.
 *
 * The browser never sees the API salt or a session token: this component only
 * obtains a Google ID token, and the token goes through `user_google_login` →
 * /api/site, where PHP verifies Google's signature before minting a session.
 * The session token is returned as an HttpOnly cookie, exactly like password
 * sign-in.
 *
 * Renders nothing when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset — a button that
 * can only fail is worse than no button.
 */

import { useEffect, useRef } from "react";

import { SITE_GOOGLE_CLIENT_ID } from "@/lib/site/config";

const GIS_SRC = "https://accounts.google.com/gsi/client";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      width?: number;
    },
  ) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

let gisPromise: Promise<void> | null = null;

/** Load Google's script once per page, shared by every mount of the modal. */
function loadGoogleIdentity(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisPromise) return gisPromise;

  gisPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    const script = existing ?? document.createElement("script");

    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        gisPromise = null;
        reject(new Error("Google Identity script failed to load"));
      },
      { once: true },
    );

    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return gisPromise;
}

export function GoogleSignInButton({
  onCredential,
}: {
  onCredential: (idToken: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Keep the latest callback without re-initialising Google on every render.
  // (Ref writes belong in an effect — React's lint rules forbid them in render.)
  const credentialHandler = useRef(onCredential);
  useEffect(() => {
    credentialHandler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!SITE_GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadGoogleIdentity()
      .then(() => {
        const container = containerRef.current;
        if (cancelled || !container || !window.google) return;

        window.google.accounts.id.initialize({
          client_id: SITE_GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response.credential) credentialHandler.current(response.credential);
          },
        });

        // Clear before rendering: re-opening the modal re-runs this effect and
        // would otherwise stack two buttons in the same div.
        container.replaceChildren();
        window.google.accounts.id.renderButton(container, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: 320,
        });
      })
      .catch(() => {
        // Leave the email form as the only path rather than showing a dead
        // control; the console already has the network error.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!SITE_GOOGLE_CLIENT_ID) return null;

  return <div ref={containerRef} className="flex w-full justify-center" />;
}
