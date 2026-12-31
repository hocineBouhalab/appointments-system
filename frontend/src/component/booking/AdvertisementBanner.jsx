import React from "react";
import "./advertisement.css";

const AdvertisementBanner = ({ text, backgroundColor, textColor, speed, fontSize, isPreview = false, fixed = false, atFooter = false }) => {
  const speeds = {
    very_slow: "10s",
    slow: "6s",
    medium: "4s",
    fast: "2s",
    very_fast: "1s",
  };
  const animationDuration = speeds[speed] || "4s";
  const parsedFontSize = Number(fontSize);
  const displayFontSize =
    Number.isFinite(parsedFontSize) && parsedFontSize > 0
      ? parsedFontSize
      : 18;
  const bannerHeight = Math.max(44, displayFontSize + 8);

  const DEFAULT_BG = '#111827'; // slate-900
  const DEFAULT_TEXT = '#FFFFFF';

  const displayText = text && text.trim() ? text : (isPreview ? ("Your advertisement text goes here — preview") : null);
  if (!displayText) return null;

  const bannerStyle = fixed
    ? {
        height: `${bannerHeight}px`,
        background: 'rgba(17,24,39,0.78)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)'
      }
    : {
        height: `${bannerHeight}px`,
        backgroundColor: backgroundColor || DEFAULT_BG,
      };

  return (
    <div
      className={`advertisement-banner ${fixed ? "fixed" : ""} ${atFooter ? "at-footer" : ""}`}
      style={bannerStyle}
    >
      <div
        className="advertisement-track"
        style={{ animationDuration }}
        dir={typeof document !== "undefined" && document.documentElement.dir === "ltr" ? "ltr" : "rtl"}
      >
        {[0, 1].map((item) => (
          <span
            key={item}
            className="advertisement-text"
            aria-hidden={item === 1}
            style={{
              color: textColor || DEFAULT_TEXT,
              fontSize: `${displayFontSize}px`,
              lineHeight: `${bannerHeight}px`,
            }}
          >
            {displayText}
          </span>
        ))}
      </div>
    </div>
  );
};

export default AdvertisementBanner;
