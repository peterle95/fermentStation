// Gooey loader (shadcn "loader-10", pasted by the user 2026-12-02). This project has no Tailwind or shadcn, so the
// utility classes and the embedded <style> are ported to GooeyLoader.css; otherwise kept close to upstream. Every
// local change is marked "FermentStation:".
import * as React from "react";
import "./GooeyLoader.css";

export interface GooeyLoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The primary color for the goo effect. */
  primaryColor?: string;
  /** The secondary color for the goo effect. */
  secondaryColor?: string;
  /** The color for the bottom border. */
  borderColor?: string;
}

const GooeyLoader = React.forwardRef<HTMLDivElement, GooeyLoaderProps>(
  ({ className, primaryColor, secondaryColor, borderColor, style: styleProp, ...props }, ref) => {
    // FermentStation: a per-instance filter id (upstream hard-codes one), stripped to characters url(#…) accepts.
    const filterId = `gooey-loader-filter-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    // FermentStation: the fallbacks are the app's colour tokens instead of shadcn's --primary / --secondary / --border.
    const style = {
      "--gooey-primary-color": primaryColor || "var(--colour-action)",
      "--gooey-secondary-color": secondaryColor || "var(--colour-action-alt)",
      "--gooey-border-color": borderColor || "var(--colour-border)",
      "--gooey-filter": `url(#${filterId})`,
      ...styleProp,
    } as React.CSSProperties;

    return (
      <div
        ref={ref}
        className={["gooey-loader-root", className].filter(Boolean).join(" ")}
        style={style}
        role="status"
        aria-label="Loading"
        {...props}
      >
        {/* SVG filter for the gooey effect */}
        <svg className="gooey-loader-defs" aria-hidden="true">
          <defs>
            <filter id={filterId}>
              <feGaussianBlur in="SourceGraphic" stdDeviation={12} result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 48 -7"
                result="goo"
              />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>

        {/* The loader element that the styles target */}
        <div className="gooey-loader" />
      </div>
    );
  }
);
GooeyLoader.displayName = "GooeyLoader";

export { GooeyLoader };
