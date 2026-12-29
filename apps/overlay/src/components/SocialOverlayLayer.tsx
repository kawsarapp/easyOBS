import React from "react";
import { SocialState } from "@kawsar/shared";
import { toBengaliDigits } from "../utils/bengaliClock.js";

export function SocialOverlayLayer({
  social,
  useBengaliDigits = true
}: {
  social: SocialState;
  useBengaliDigits?: boolean;
}) {
  const totalViewers = social.viewers.facebookViewers + social.viewers.youtubeViewers;
  const totalVotes = social.poll.options.reduce((sum, o) => sum + o.votes, 0);

  return (
    <>
      {/* Unified Live Viewer Pill (F-SOC-04) */}
      {social.viewers.showOnScreen && (
        <div className="kawsar-viewer-pill">
          <span className="kawsar-viewer-eye">👁</span>
          <span>
            {useBengaliDigits
              ? toBengaliDigits(totalViewers.toLocaleString("en-US"))
              : totalViewers.toLocaleString("en-US")}{" "}
            দর্শক
          </span>
        </div>
      )}

      {/* Live Comment-Driven Poll Overlay (F-SOC-02) */}
      {social.poll.visible && (
        <div className="kawsar-poll-card kawsar-glass">
          <div className="kawsar-poll-badge">লাইভ পোল · মোট ভোট: {useBengaliDigits ? toBengaliDigits(String(totalVotes)) : totalVotes}</div>
          <div className="kawsar-poll-q">{social.poll.question}</div>
          <div className="kawsar-poll-options">
            {(() => {
              const rawPcts = social.poll.options.map((opt) =>
                totalVotes > 0 ? Math.floor((opt.votes / totalVotes) * 100) : 0
              );
              if (totalVotes > 0) {
                const rem = 100 - rawPcts.reduce((a, b) => a + b, 0);
                if (rem > 0 && rawPcts.length > 0) {
                  rawPcts[0] = (rawPcts[0] ?? 0) + rem;
                }
              }
              return social.poll.options.map((opt, idx) => {
                const pct = rawPcts[idx] ?? 0;
                return (
                  <div key={opt.id} className="kawsar-poll-opt">
                    <div className="kawsar-poll-opt-top">
                      <span>{opt.label}</span>
                      <strong>{useBengaliDigits ? toBengaliDigits(`${pct}%`) : `${pct}%`}</strong>
                    </div>
                    <div className="kawsar-poll-track">
                      <div className="kawsar-poll-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* Pinned Viewer Comment Card (F-SOC-01) */}
      {social.pinnedComment && (
        <div className="kawsar-comment-pin kawsar-glass">
          <div className={`kawsar-comment-plat plat-${social.pinnedComment.platform}`}>
            {social.pinnedComment.platform === "facebook"
              ? "Facebook Live"
              : social.pinnedComment.platform === "youtube"
                ? "YouTube Live"
                : "Viewer Comment"}
          </div>
          <div className="kawsar-comment-row">
            {social.pinnedComment.authorAvatar ? (
              <img
                src={social.pinnedComment.authorAvatar}
                alt={social.pinnedComment.authorName}
                className="kawsar-comment-avatar"
              />
            ) : (
              <div className="kawsar-comment-initial">
                {social.pinnedComment.authorName.slice(0, 1)}
              </div>
            )}
            <div>
              <div className="kawsar-comment-author">{social.pinnedComment.authorName}</div>
              <div className="kawsar-comment-msg">{social.pinnedComment.message}</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
