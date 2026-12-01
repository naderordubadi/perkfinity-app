"use client";

import React, { useEffect, useState } from "react";
import {
  MoodBoxConfig,
  MoodViewModel,
  nextMoodSponsorStartIndex,
} from "@/lib/moodConcierge";

interface MoodConciergeProps {
  model: MoodViewModel;
  isLight: boolean;
  sponsoredMerchants: any[];
  onSelectBox: (box: MoodBoxConfig) => void;
  onSkipToAll: () => void;
  onSelectSponsor: (merchant: any) => void;
}

export default function MoodConcierge({
  model,
  isLight,
  sponsoredMerchants,
  onSelectBox,
  onSkipToAll,
  onSelectSponsor,
}: MoodConciergeProps) {
  const [slideIdx, setSlideIdx] = useState<number>(0);
  const [didInitSponsorIdx, setDidInitSponsorIdx] = useState(false);

  // Initialize fair round-robin starting sponsor index once sponsors are available
  useEffect(() => {
    if (!didInitSponsorIdx && sponsoredMerchants.length > 0) {
      const start = nextMoodSponsorStartIndex(sponsoredMerchants.length);
      setSlideIdx(start);
      setDidInitSponsorIdx(true);
    } else if (slideIdx >= sponsoredMerchants.length && sponsoredMerchants.length > 0) {
      setSlideIdx(0);
    }
  }, [sponsoredMerchants.length, didInitSponsorIdx, slideIdx]);

  // Auto-advance through sponsors every 4 seconds (Sponsors-only on Mood screen)
  useEffect(() => {
    if (sponsoredMerchants.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % sponsoredMerchants.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [sponsoredMerchants.length, slideIdx]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sponsoredMerchants.length <= 1) return;
    setSlideIdx((prev) => (prev - 1 + sponsoredMerchants.length) % sponsoredMerchants.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sponsoredMerchants.length <= 1) return;
    setSlideIdx((prev) => (prev + 1) % sponsoredMerchants.length);
  };

  const activeSponsor =
    sponsoredMerchants.length > 0
      ? sponsoredMerchants[slideIdx % sponsoredMerchants.length]
      : null;

  return (
    <div
      className="pf-mood-viewport"
      style={{
        background: "var(--bg-gradient)",
        fontFamily: "Outfit, sans-serif",
        color: "var(--text-main)",
        paddingTop: "var(--safe-top, 44px)",
        paddingBottom: "calc(104px + var(--safe-bottom, 0px))",
        paddingLeft: "1.25rem",
        paddingRight: "1.25rem",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        width: "100%",
        maxWidth: "860px",
        margin: "0 auto",
      }}
    >
      {/* Top Sponsors-Only Carousel (0ms Warm Cache + Fair Round-Robin) */}
      <div
        style={{
          paddingTop: "clamp(6px, 1.1dvh, 12px)",
          paddingBottom: "clamp(8px, 1.4dvh, 14px)",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "clamp(112px, 18.2dvh, 168px)",
            borderRadius: "18px",
            overflow: "hidden",
            border: "1px solid rgba(139, 92, 246, 0.35)",
            boxSizing: "border-box",
            boxShadow: isLight
              ? "0 6px 20px rgba(15, 23, 42, 0.08)"
              : "0 8px 24px rgba(0, 0, 0, 0.28)",
          }}
        >
          {activeSponsor ? (
            (() => {
              const bannerUrl = activeSponsor.promo_banner_url || activeSponsor.cover_photo_url;
              const hasCover = !!bannerUrl;
              const offerText = activeSponsor.welcome_offer_text || activeSponsor.latest_offer_title;
              return (
                <div
                  onClick={() => onSelectSponsor(activeSponsor)}
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "100%",
                    cursor: "pointer",
                    backgroundImage: hasCover
                      ? `linear-gradient(to bottom, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.72) 100%), url('${bannerUrl}')`
                      : "linear-gradient(135deg, #1E1B4B 0%, #0F172A 100%)",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    padding: "clamp(0.75rem, 1.8dvh, 1.15rem) 1.25rem",
                  }}
                >
                  {!hasCover && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "0.75rem",
                      }}
                    >
                      {activeSponsor.logo_url ? (
                        <div
                          style={{
                            width: "clamp(64px, 10dvh, 88px)",
                            height: "clamp(64px, 10dvh, 88px)",
                            borderRadius: "20px",
                            background: "rgba(255,255,255,0.09)",
                            border: "1px solid rgba(255,255,255,0.16)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                            boxShadow: "0 8px 28px rgba(0,0,0,0.45)",
                          }}
                        >
                          <img
                            src={activeSponsor.logo_url}
                            style={{ width: "85%", height: "85%", objectFit: "contain" }}
                            alt=""
                          />
                        </div>
                      ) : (
                        <div
                          className="pf-mood-sponsor-white"
                          style={{
                            fontSize: "clamp(1.3rem, 2.8dvh, 1.8rem)",
                            fontWeight: 900,
                            letterSpacing: "-0.02em",
                            textAlign: "center",
                            textShadow: "0 4px 12px rgba(0,0,0,0.5)",
                          }}
                        >
                          {activeSponsor.business_name}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    style={{
                      position: "relative",
                      zIndex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.3rem",
                    }}
                  >
                    <div>
                      <span
                        className="pf-mood-sponsor-white"
                        style={{
                          background: "rgba(0, 0, 0, 0.56)",
                          border: "1px solid rgba(255, 255, 255, 0.22)",
                          backdropFilter: "blur(6px)",
                          WebkitBackdropFilter: "blur(6px)",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          fontSize: "0.66rem",
                          fontWeight: 600,
                          letterSpacing: "0.02em",
                          display: "inline-block",
                        }}
                      >
                        Sponsored
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.55rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        className="pf-mood-sponsor-white"
                        style={{
                          fontSize: "clamp(0.98rem, 2.2dvh, 1.18rem)",
                          fontWeight: 800,
                          textShadow: "0 2px 8px rgba(0,0,0,0.9)",
                        }}
                      >
                        {activeSponsor.business_name}
                      </span>
                      {offerText && (
                        <span
                          className="pf-mood-sponsor-white"
                          style={{
                            background: "#8B5CF6",
                            border: "1px solid rgba(139,92,246,0.55)",
                            padding: "2.5px 8.5px",
                            borderRadius: "8px",
                            fontSize: "clamp(0.68rem, 1.5dvh, 0.74rem)",
                            fontWeight: 700,
                            boxShadow: "0 4px 12px rgba(139,92,246,0.32)",
                          }}
                        >
                          {offerText}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div
              onClick={onSkipToAll}
              style={{
                width: "100%",
                height: "100%",
                cursor: "pointer",
                background: "linear-gradient(135deg, #2E1065 0%, #0F172A 65%, #064E3B 100%)",
                padding: "1.1rem 1.35rem",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: "0.35rem",
              }}
            >
              <div
                className="pf-mood-sponsor-white"
                style={{ fontSize: "1.08rem", fontWeight: 800 }}
              >
                Instant Local &amp; Online Perks
              </div>
              <div
                style={{
                  fontSize: "0.8rem",
                  color: "rgba(255,255,255,0.78)",
                  fontWeight: 500,
                }}
              >
                100% Privacy-First • Never shares your personal info with stores
              </div>
            </div>
          )}

          {sponsoredMerchants.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous sponsor"
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  background: "rgba(15,23,42,0.48)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.9rem",
                  fontWeight: "bold",
                  cursor: "pointer",
                  zIndex: 2,
                  outline: "none",
                }}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next sponsor"
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  background: "rgba(15,23,42,0.48)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.9rem",
                  fontWeight: "bold",
                  cursor: "pointer",
                  zIndex: 2,
                  outline: "none",
                }}
              >
                ›
              </button>
              <div
                style={{
                  position: "absolute",
                  bottom: "7px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  display: "flex",
                  gap: "5px",
                  zIndex: 2,
                }}
              >
                {sponsoredMerchants.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIdx(idx);
                    }}
                    style={{
                      width: "5.5px",
                      height: "5.5px",
                      borderRadius: "50%",
                      background:
                        slideIdx % sponsoredMerchants.length === idx
                          ? "#8B5CF6"
                          : "rgba(255,255,255,0.42)",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Personalized Time-of-Day Greeting + Skip Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "0.75rem",
          paddingBottom: "clamp(8px, 1.4dvh, 14px)",
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "clamp(0.78rem, 1.75dvh, 0.9rem)",
              fontWeight: 700,
              color: isLight ? "#475569" : "rgba(255,255,255,0.68)",
              lineHeight: 1.2,
            }}
          >
            {model.greeting}
          </div>
          <h1
            style={{
              margin: "2px 0 0 0",
              fontSize: "clamp(1.18rem, 2.75dvh, 1.5rem)",
              fontWeight: 800,
              color: isLight ? "#0F172A" : "#F8FAFC",
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
            }}
          >
            {model.headline}
          </h1>
        </div>

        <button
          type="button"
          onClick={onSkipToAll}
          style={{
            background: isLight ? "rgba(109, 40, 217, 0.08)" : "rgba(139, 92, 246, 0.16)",
            border: isLight
              ? "1px solid rgba(109, 40, 217, 0.22)"
              : "1px solid rgba(139, 92, 246, 0.35)",
            borderRadius: "999px",
            padding: "5px 12px",
            fontSize: "0.76rem",
            fontWeight: 700,
            color: isLight ? "#6D28D9" : "#DDD6FE",
            cursor: "pointer",
            fontFamily: "Outfit, sans-serif",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          Skip →
        </button>
      </div>

      {/* Adaptive 6-Box Grid (2x3 on Portrait Phones, 3x2 on Wide Tablets/Foldables) */}
      <div className="pf-mood-grid">
        {model.boxes.map((box) => (
          <button
            key={box.id}
            type="button"
            onClick={() => onSelectBox(box)}
            className="pf-mood-tile"
            style={{
              background: isLight ? box.bgLight : box.bgDark,
              border: `1.25px solid ${isLight ? box.borderLight : box.borderDark}`,
              borderRadius: "clamp(14px, 2.2dvh, 20px)",
              padding: "clamp(9px, 1.6dvh, 14px) clamp(11px, 2.8vw, 15px)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "stretch",
              textAlign: "left",
              cursor: "pointer",
              fontFamily: "Outfit, sans-serif",
              minHeight: 0,
              minWidth: 0,
              overflow: "hidden",
              boxShadow: isLight
                ? "0 4px 12px rgba(15, 23, 42, 0.04)"
                : "0 4px 16px rgba(0, 0, 0, 0.18)",
              transition: "transform 0.14s ease, box-shadow 0.14s ease",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                width: "100%",
              }}
            >
              <span
                style={{
                  fontSize: "clamp(1.32rem, 3.1dvh, 1.85rem)",
                  lineHeight: 1.08,
                }}
              >
                {box.icon}
              </span>
              <span
                style={{
                  fontSize: "clamp(0.82rem, 1.8dvh, 0.98rem)",
                  fontWeight: 800,
                  color: isLight ? "#6D28D9" : "#C4B5FD",
                  lineHeight: 1,
                }}
              >
                →
              </span>
            </div>

            <div style={{ width: "100%", minWidth: 0 }}>
              <div
                style={{
                  fontSize: "clamp(0.84rem, 1.95dvh, 1.02rem)",
                  fontWeight: 800,
                  color: isLight ? "#0F172A" : "#F8FAFC",
                  lineHeight: 1.15,
                  letterSpacing: "-0.01em",
                }}
              >
                {box.title}
              </div>
              <div
                style={{
                  marginTop: "clamp(2px, 0.4dvh, 4px)",
                  fontSize: "clamp(0.68rem, 1.45dvh, 0.77rem)",
                  fontWeight: 500,
                  color: isLight ? "#475569" : "rgba(255,255,255,0.68)",
                  lineHeight: 1.18,
                }}
              >
                {box.subtitle}
              </div>
            </div>
          </button>
        ))}
      </div>

      <style>{`
        .pf-mood-viewport {
          height: 100dvh;
          overflow: hidden;
        }
        .pf-mood-sponsor-white {
          color: #FFFFFF !important;
        }
        .pf-mood-grid {
          flex: 1;
          min-height: 0;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          grid-template-rows: repeat(3, minmax(0, 1fr));
          gap: clamp(8px, 1.3dvh, 12px);
        }
        .pf-mood-tile:active {
          transform: scale(0.975);
        }
        @media (min-width: 640px), (horizontal-viewport-segments: 2) {
          .pf-mood-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            grid-template-rows: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }
        }
        @media (max-height: 520px) {
          .pf-mood-viewport {
            height: auto !important;
            min-height: 100dvh;
            overflow-y: auto !important;
          }
          .pf-mood-grid {
            grid-template-rows: repeat(2, minmax(105px, 1fr));
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
      `}</style>
    </div>
  );
}
