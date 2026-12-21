import { useEffect, useRef } from "preact/hooks";
import { DUMMY_TOKEN, SITE_KEY, allowDummyToken } from "../lib/turnstile";

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function TurnstileBox(props: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let widgetId = "";
    let cancelled = false;
    const finish = (token: string) => {
      if (!cancelled) props.onToken(token);
    };
    const mount = () => {
      if (!ref.current || !window.turnstile) return;
      widgetId = window.turnstile.render(ref.current, {
        sitekey: SITE_KEY,
        callback: (token: string) => finish(token),
      });
    };
    const existing = document.querySelector("script[data-turnstile]");
    if (window.turnstile) mount();
    else if (!existing) {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.dataset.turnstile = "1";
      script.onload = () => mount();
      script.onerror = () => {
        if (allowDummyToken(SITE_KEY)) finish(DUMMY_TOKEN);
      };
      document.head.appendChild(script);
    } else {
      existing.addEventListener("load", () => mount());
    }
    const timer = window.setTimeout(() => {
      if (allowDummyToken(SITE_KEY)) finish(DUMMY_TOKEN);
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, []);
  return <div ref={ref} class="turnstile" />;
}
