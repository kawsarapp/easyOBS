import crypto from "node:crypto";
import {
  EASYOBS_META,
  SocialComment,
  SocialCommentSchema,
  SocialPlatform,
  SocialPoll,
  SocialPollSchema,
  SocialState,
  SocialStateSchema,
  createDefaultSocialState,
  sanitizeText
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export type SocialChangeListener = (state: SocialState) => void;

export class SocialLiveService {
  private readonly db: EasyObsDatabase;
  private brandId: string;
  private state: SocialState;
  private listeners = new Set<SocialChangeListener>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor(db: EasyObsDatabase, initialBrandId = "kawsar_easyobs_default_brand") {
    this.db = db;
    this.brandId = initialBrandId;
    this.state = this.loadOrInit(initialBrandId);
    this.syncPoller();
  }

  onChange(listener: SocialChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): SocialState {
    return this.state;
  }

  switchBrand(brandId: string): SocialState {
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.syncPoller();
    this.emit();
    return this.state;
  }

  /**
   * Ingests a social comment with strict XSS sanitization and automatic live poll tallying.
   */
  ingestComment(params: {
    id?: string;
    platform: SocialPlatform;
    authorName: string;
    authorAvatar?: string;
    message: string;
    createdAt?: number;
  }): SocialState {
    const id =
      params.id?.trim() ||
      `${EASYOBS_META.obsIdPrefix}soc_${crypto.randomBytes(5).toString("hex")}`;

    if (this.state.comments.some((c) => c.id === id)) {
      return this.state;
    }

    const comment: SocialComment = SocialCommentSchema.parse({
      id,
      platform: params.platform,
      authorName: params.authorName,
      authorAvatar: params.authorAvatar ?? "",
      message: params.message,
      createdAt: params.createdAt ?? Date.now()
    });

    const next = structuredClone(this.state);
    next.comments = [comment, ...next.comments].slice(0, 120);

    // Automatic comment-driven Poll tally (deduplicated per author)
    if (next.poll.active) {
      const authorKey = `${comment.platform}:${comment.authorName.toLowerCase()}`;
      if (!next.poll.votedAuthors.includes(authorKey)) {
        const lowerMsg = comment.message.toLowerCase();
        const matched = next.poll.options.find(
          (opt) => opt.keyword && lowerMsg.includes(opt.keyword.toLowerCase())
        );
        if (matched) {
          matched.votes += 1;
          next.poll.votedAuthors.push(authorKey);
        }
      }
    }

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  pinComment(commentId: string): SocialState {
    const target = this.state.comments.find((c) => c.id === commentId);
    if (!target) return this.state;
    this.state = {
      ...this.state,
      pinnedComment: target,
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  unpinComment(): SocialState {
    this.state = {
      ...this.state,
      pinnedComment: null,
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  updatePoll(rawPoll: unknown, resetVotes = false): SocialState {
    const parsed: SocialPoll = SocialPollSchema.parse(rawPoll);
    if (resetVotes) {
      parsed.votedAuthors = [];
      parsed.options = parsed.options.map((o) => ({ ...o, votes: 0 }));
    }
    this.state = {
      ...this.state,
      poll: parsed,
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  castManualVote(optionId: string): SocialState {
    const next = structuredClone(this.state);
    const opt = next.poll.options.find((o) => o.id === optionId);
    if (!opt) return this.state;
    opt.votes += 1;
    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  updateViewers(params: {
    showOnScreen?: boolean;
    facebookViewers?: number;
    youtubeViewers?: number;
  }): SocialState {
    this.state = {
      ...this.state,
      viewers: {
        showOnScreen: params.showOnScreen ?? this.state.viewers.showOnScreen,
        facebookViewers:
          params.facebookViewers !== undefined
            ? Math.max(0, Math.round(params.facebookViewers))
            : this.state.viewers.facebookViewers,
        youtubeViewers:
          params.youtubeViewers !== undefined
            ? Math.max(0, Math.round(params.youtubeViewers))
            : this.state.viewers.youtubeViewers,
        updatedAt: Date.now()
      },
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  updateConnectors(raw: Partial<SocialState["connectors"]>): SocialState {
    this.state = {
      ...this.state,
      connectors: {
        ...this.state.connectors,
        ...raw,
        lastPollError: ""
      },
      revision: this.state.revision + 1
    };
    this.persist();
    this.syncPoller();
    this.emit();
    return this.state;
  }

  async pollExternalPlatforms(): Promise<void> {
    const conn = this.state.connectors;
    const errors: string[] = [];

    // YouTube Live Chat Data API v3
    if (conn.youtubeEnabled && conn.youtubeApiKey && conn.youtubeLiveChatId) {
      try {
        const url = `https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${encodeURIComponent(
          conn.youtubeLiveChatId
        )}&part=snippet,authorDetails&key=${encodeURIComponent(conn.youtubeApiKey)}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as {
            items?: Array<{
              id: string;
              snippet?: { displayMessage?: string; publishedAt?: string };
              authorDetails?: { displayName?: string; profileImageUrl?: string };
            }>;
          };
          for (const item of data.items ?? []) {
            this.ingestComment({
              id: `yt_${item.id}`,
              platform: "youtube",
              authorName: item.authorDetails?.displayName ?? "YouTube Viewer",
              authorAvatar: item.authorDetails?.profileImageUrl ?? "",
              message: item.snippet?.displayMessage ?? "",
              createdAt: item.snippet?.publishedAt
                ? Date.parse(item.snippet.publishedAt) || Date.now()
                : Date.now()
            });
          }
        } else {
          errors.push(`YouTube API HTTP ${res.status}`);
        }
      } catch (err) {
        errors.push(`YouTube: ${err instanceof Error ? err.message : "Poll failed"}`);
      }
    }

    // Facebook Live Graph API
    if (conn.facebookEnabled && conn.facebookAccessToken && conn.facebookLiveVideoId) {
      try {
        const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(
          conn.facebookLiveVideoId
        )}/comments?fields=id,message,from,created_time&order=reverse_chronological&limit=25&access_token=${encodeURIComponent(
          conn.facebookAccessToken
        )}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as {
            data?: Array<{
              id: string;
              message?: string;
              from?: { name?: string };
              created_time?: string;
            }>;
          };
          for (const item of data.data ?? []) {
            this.ingestComment({
              id: `fb_${item.id}`,
              platform: "facebook",
              authorName: item.from?.name ?? "Facebook Viewer",
              message: item.message ?? "",
              createdAt: item.created_time
                ? Date.parse(item.created_time) || Date.now()
                : Date.now()
            });
          }
        } else {
          errors.push(`Facebook API HTTP ${res.status}`);
        }
      } catch (err) {
        errors.push(`Facebook: ${err instanceof Error ? err.message : "Poll failed"}`);
      }
    }

    if (errors.length > 0) {
      this.state = {
        ...this.state,
        connectors: {
          ...this.state.connectors,
          lastPollError: sanitizeText(errors.join(" | "), 200)
        }
      };
      this.emit();
    }
  }

  dispose(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private syncPoller(): void {
    this.dispose();
    const c = this.state.connectors;
    if (
      (c.youtubeEnabled && c.youtubeApiKey && c.youtubeLiveChatId) ||
      (c.facebookEnabled && c.facebookAccessToken && c.facebookLiveVideoId)
    ) {
      this.pollTimer = setInterval(() => {
        void this.pollExternalPlatforms();
      }, 6000);
    }
  }

  private loadOrInit(brandId: string): SocialState {
    const row = this.db.db
      .prepare("SELECT state_json FROM social_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = SocialStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId };
      } catch {
        // Fallback to clean defaults
      }
    }
    const fresh = createDefaultSocialState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare("INSERT OR REPLACE INTO social_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)")
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
