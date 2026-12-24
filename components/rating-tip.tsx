"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import type { Why } from "@/lib/types";

const WIDTH = 288;

/** Shows why a rating was given, on hover, keyboard focus or a tap. */
export function RatingTip({ why, children }: { why: Why; children: React.ReactNode }) {
  const id = useId();
  const [at, setAt] = useState<React.CSSProperties>();

  const show = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const left = Math.max(8, Math.min(box.left, document.documentElement.clientWidth - WIDTH - 8));
    // Above the badge when there is little room below it.
    setAt(
      box.bottom > window.innerHeight - 200
        ? { left, bottom: window.innerHeight - box.top + 6 }
        : { left, top: box.bottom + 6 },
    );
  };
  const hide = () => setAt(undefined);

  // The popup is placed on the screen, so it would be left behind when the page scrolls.
  useEffect(() => {
    if (!at) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [at]);

  return (
    <span
      className="tip"
      tabIndex={0}
      aria-describedby={at ? id : undefined}
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
      onClick={(e) => show(e.currentTarget)}
    >
      {children}
      {at &&
        createPortal(
          <span role="tooltip" id={id} className="tip-box" style={{ ...at, width: WIDTH }}>
            <strong>{why.title}</strong>
            {why.points.length ? (
              why.points.map((point, i) => (
                <span key={point}>
                  {i + 1}. {point}
                </span>
              ))
            ) : (
              <span>No reasons were sent for this day.</span>
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}
