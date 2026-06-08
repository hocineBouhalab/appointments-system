import React, { useEffect, useState } from "react";
import "./advertisement.css";

const AdvertisementBanner = ({ text, backgroundColor, textColor, speed, fontSize, isPreview = false, fixed = false }) => {
  const [animationDuration, setAnimationDuration] = useState("8s");

  useEffect(() => {
    // Durations chosen so `very_slow` is 10s and others are progressively faster
    const speeds = {
      very_slow: "10s",
      slow: "6s",
      medium: "4s",
      fast: "2s",
      very_fast: "1s",
    };
    setAnimationDuration(speeds[speed] || "4s");
  }, [speed]);

  const DEFAULT_BG = '#111827'; // slate-900
  const DEFAULT_TEXT = '#FFFFFF';

  const displayText = text && text.trim() ? text : (isPreview ? ("Your advertisement text goes here — preview") : null);
  if (!displayText) return null;

  const bannerStyle = fixed
    ? {
        background: 'rgba(17,24,39,0.78)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)'
      }
    : { backgroundColor: backgroundColor || DEFAULT_BG };

  return (
    <div
      className={`advertisement-banner ${fixed ? 'fixed' : ''}`}
      style={bannerStyle}
    >
      <div className="advertisement-content">
        <span
          className="advertisement-text"
          style={{
            color: textColor || DEFAULT_TEXT,
            fontSize: `${fontSize || 18}px`,
            animationDuration: animationDuration,
          }}
        >
          {displayText}
        </span>
      </div>
    </div>
  );
};

export default AdvertisementBanner;
