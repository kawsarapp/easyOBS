import {
  SportsCardMode,
  SportsState,
  SportsStateSchema,
  SportsStingerType,
  createDefaultSportsState,
  sanitizeText
} from "@kawsar/shared";
import { EasyObsDatabase } from "../db/database.js";

export type SportsChangeListener = (state: SportsState) => void;

const MAX_SPORTS_UNDO = 30;

export interface CricketBallInput {
  runs: number;
  extra?: "none" | "wide" | "noball" | "bye" | "legbye";
  wicket?: boolean;
  newBatterName?: string;
  nextBowlerName?: string;
}

export interface GenericScoreInput {
  team: "home" | "away";
  deltaScore?: number;
  deltaSets?: number;
  yellowCard?: boolean;
  redCard?: boolean;
  periodLabel?: string;
  eventNote?: string;
  stingerType?: SportsStingerType;
}

export class SportsEngine {
  private readonly db: EasyObsDatabase;
  private brandId: string;
  private state: SportsState;
  private listeners = new Set<SportsChangeListener>();
  private replayClearTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(db: EasyObsDatabase, initialBrandId = "kawsar_easyobs_default_brand") {
    this.db = db;
    this.brandId = initialBrandId;
    this.state = this.loadOrInit(initialBrandId);
  }

  onChange(listener: SportsChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): SportsState {
    return this.state;
  }

  switchBrand(brandId: string): SportsState {
    this.brandId = brandId;
    this.state = this.loadOrInit(brandId);
    this.emit();
    return this.state;
  }

  replaceState(raw: unknown): SportsState {
    this.pushUndoSnapshot();
    const parsed = SportsStateSchema.parse(raw);
    this.state = {
      ...parsed,
      brandId: this.brandId,
      revision: this.state.revision + 1,
      undoDepth: this.countUndo()
    };
    this.persist();
    this.emit();
    return this.state;
  }

  setCardMode(activeCard: SportsCardMode): SportsState {
    this.state = {
      ...this.state,
      activeCard,
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  triggerStinger(
    type: SportsStingerType,
    title?: string,
    subtitle?: string,
    durationMs = 4000
  ): SportsState {
    const bn = this.state.language === "bn";
    const defaultTitles: Record<SportsStingerType, string> = {
      none: "",
      four: bn ? "৪! চার!" : "FOUR! 4!",
      six: bn ? "৬! ছক্কা!" : "SIX! MAXIMUM!",
      wicket: bn ? "আউট! উইকেট!" : "WICKET! OUT!",
      goal: bn ? "গোল! GOAL!" : "GOAL!",
      super_raid: bn ? "সুপার রেইড!" : "SUPER RAID!",
      three_pointer: bn ? "৩ পয়েন্টার!" : "3-POINTER!",
      replay: bn ? "ইনস্ট্যান্ট রিপ্লে" : "INSTANT REPLAY"
    };

    this.state = {
      ...this.state,
      stinger: {
        type,
        title: sanitizeText(title || defaultTitles[type], 80),
        subtitle: sanitizeText(subtitle || "", 140),
        triggeredAt: type === "none" ? 0 : Date.now(),
        durationMs
      },
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();
    return this.state;
  }

  activateReplayBadge(speedLabel: string, durationSec = 10): SportsState {
    if (this.replayClearTimer) clearTimeout(this.replayClearTimer);
    this.state = {
      ...this.state,
      replayBadgeActive: true,
      replaySpeedLabel: sanitizeText(speedLabel, 20),
      stinger: {
        type: "replay",
        title: this.state.language === "bn" ? "রিপ্লে" : "REPLAY",
        subtitle: `${speedLabel} স্লো-মোশন`,
        triggeredAt: Date.now(),
        durationMs: 2500
      },
      revision: this.state.revision + 1
    };
    this.persist();
    this.emit();

    this.replayClearTimer = setTimeout(() => {
      this.state = {
        ...this.state,
        replayBadgeActive: false,
        revision: this.state.revision + 1
      };
      this.persist();
      this.emit();
    }, Math.max(3, Math.min(45, durationSec)) * 1000);

    return this.state;
  }

  /**
   * Records a Cricket ball delivery with full automatic math:
   * runs, extras, wickets, over progression, strike rotation, partnership, batting/bowling cards & auto stingers.
   */
  recordCricketBall(input: CricketBallInput): SportsState {
    this.pushUndoSnapshot();
    const next = structuredClone(this.state);
    const c = next.cricket;
    const extra = input.extra ?? "none";
    const runs = Math.max(0, Math.min(7, Math.round(input.runs)));
    const isLegalBall = extra !== "wide" && extra !== "noball";
    const extraPenalty = extra === "wide" || extra === "noball" ? 1 : 0;
    const totalBallRuns = runs + extraPenalty;

    c.runs += totalBallRuns;
    c.partnershipRuns += totalBallRuns;
    if (isLegalBall) {
      c.balls += 1;
      c.partnershipBalls += 1;
      c.bowlerBalls += 1;
    }

    // Batter runs & balls (wide doesn't count as batter ball; bye/legbye don't credit batter runs)
    if (extra !== "wide") {
      c.strikerBalls += 1;
    }
    const batRuns = extra === "bye" || extra === "legbye" || extra === "wide" ? 0 : runs;
    c.strikerRuns += batRuns;

    // Bowler runs conceded (bye/legbye excluded)
    if (extra !== "bye" && extra !== "legbye") {
      c.bowlerRuns += totalBallRuns;
    }

    // Sync batting card entry for current striker
    const upsertBatter = (name: string, bRuns: number, bBalls: number, fourAdd: number, sixAdd: number, outFlag: boolean) => {
      const idx = c.battingCard.findIndex((b) => b.name === name);
      if (idx >= 0) {
        const b = c.battingCard[idx]!;
        b.runs = bRuns;
        b.balls = bBalls;
        b.fours += fourAdd;
        b.sixes += sixAdd;
        if (outFlag) {
          b.out = true;
          b.dismissal = `b ${c.bowlerName}`;
        }
      } else {
        c.battingCard.push({
          name,
          runs: bRuns,
          balls: bBalls,
          fours: fourAdd,
          sixes: sixAdd,
          out: outFlag,
          dismissal: outFlag ? `b ${c.bowlerName}` : "not out"
        });
      }
    };

    upsertBatter(
      c.strikerName,
      c.strikerRuns,
      c.strikerBalls,
      batRuns === 4 ? 1 : 0,
      batRuns === 6 ? 1 : 0,
      Boolean(input.wicket)
    );

    // Sync bowling card
    const bIdx = c.bowlingCard.findIndex((bw) => bw.name === c.bowlerName);
    if (bIdx >= 0) {
      const bw = c.bowlingCard[bIdx]!;
      bw.balls = c.bowlerBalls;
      bw.runsConceded = c.bowlerRuns;
      bw.wickets = c.bowlerWickets + (input.wicket ? 1 : 0);
    } else {
      c.bowlingCard.push({
        name: c.bowlerName,
        balls: c.bowlerBalls,
        runsConceded: c.bowlerRuns,
        wickets: c.bowlerWickets + (input.wicket ? 1 : 0)
      });
    }

    // Over-by-over ball chip
    const chip = input.wicket
      ? "W"
      : extra === "wide"
        ? runs > 0
          ? `${runs + 1}Wd`
          : "Wd"
        : extra === "noball"
          ? runs > 0
            ? `${runs + 1}Nb`
            : "Nb"
          : String(runs);
    c.thisOver.push(chip);

    // Wicket handling
    if (input.wicket && c.wickets < 10) {
      c.wickets += 1;
      c.bowlerWickets += 1;
      c.partnershipRuns = 0;
      c.partnershipBalls = 0;
      const incoming = sanitizeText(input.newBatterName || "", 60);
      c.strikerName = incoming || `ব্যাটার #${c.wickets + 2}`;
      c.strikerRuns = 0;
      c.strikerBalls = 0;
    } else if (runs % 2 === 1) {
      // Odd runs rotate strike
      this.swapStrikeInternal(c);
    }

    // End of over: rotate strike and reset over chips
    if (isLegalBall && c.balls % 6 === 0) {
      this.swapStrikeInternal(c);
      c.thisOver = [];
      if (input.nextBowlerName) {
        const nextBowler = sanitizeText(input.nextBowlerName, 60);
        const existing = c.bowlingCard.find((bw) => bw.name === nextBowler);
        c.bowlerName = nextBowler;
        c.bowlerBalls = existing?.balls ?? 0;
        c.bowlerRuns = existing?.runsConceded ?? 0;
        c.bowlerWickets = existing?.wickets ?? 0;
      }
    }

    // Auto celebratory stingers on Wicket, 6, or 4
    const bn = next.language === "bn";
    if (input.wicket) {
      next.stinger = {
        type: "wicket",
        title: bn ? "আউট! উইকেট!" : "WICKET! OUT!",
        subtitle: `${c.bowlerName} · ${c.runs}/${c.wickets}`,
        triggeredAt: Date.now(),
        durationMs: 4200
      };
    } else if (batRuns === 6) {
      next.stinger = {
        type: "six",
        title: bn ? "৬! বিশাল ছক্কা!" : "SIX! MAXIMUM!",
        subtitle: `${c.strikerName} (${c.strikerRuns}*)`,
        triggeredAt: Date.now(),
        durationMs: 3800
      };
    } else if (batRuns === 4) {
      next.stinger = {
        type: "four",
        title: bn ? "৪! দারুণ চার!" : "FOUR! BOUNDARY!",
        subtitle: `${c.strikerName} (${c.strikerRuns}*)`,
        triggeredAt: Date.now(),
        durationMs: 3200
      };
    }

    next.revision = this.state.revision + 1;
    next.undoDepth = this.countUndo();
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  swapCricketStrike(): SportsState {
    this.pushUndoSnapshot();
    const next = structuredClone(this.state);
    this.swapStrikeInternal(next.cricket);
    next.revision = this.state.revision + 1;
    next.undoDepth = this.countUndo();
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  recordGenericScore(input: GenericScoreInput): SportsState {
    this.pushUndoSnapshot();
    const next = structuredClone(this.state);
    const g = next.generic;
    const isHome = input.team === "home";

    if (input.deltaScore) {
      if (isHome) g.homeScore = Math.max(0, g.homeScore + input.deltaScore);
      else g.awayScore = Math.max(0, g.awayScore + input.deltaScore);
    }
    if (input.deltaSets) {
      if (isHome) g.homeSets = Math.max(0, g.homeSets + input.deltaSets);
      else g.awaySets = Math.max(0, g.awaySets + input.deltaSets);
    }
    if (input.yellowCard) {
      if (isHome) g.homeYellowCards += 1;
      else g.awayYellowCards += 1;
    }
    if (input.redCard) {
      if (isHome) g.homeRedCards += 1;
      else g.awayRedCards += 1;
    }
    if (input.periodLabel !== undefined) {
      g.periodLabel = sanitizeText(input.periodLabel, 30);
    }
    if (input.eventNote !== undefined) {
      g.lastEventNote = sanitizeText(input.eventNote, 120);
    }

    // Auto stinger for Goal (football), Super Raid (kabaddi), 3-Pointer (basketball)
    const teamName = isHome ? next.homeTeam.name : next.awayTeam.name;
    const autoStinger: SportsStingerType =
      input.stingerType ??
      (next.sport === "football" && (input.deltaScore ?? 0) > 0
        ? "goal"
        : next.sport === "basketball" && input.deltaScore === 3
          ? "three_pointer"
          : next.sport === "kabaddi" && (input.deltaScore ?? 0) >= 3
            ? "super_raid"
            : "none");

    if (autoStinger !== "none") {
      const bn = next.language === "bn";
      next.stinger = {
        type: autoStinger,
        title:
          autoStinger === "goal"
            ? bn
              ? "গোল! GOAL!"
              : "GOAL!"
            : autoStinger === "three_pointer"
              ? bn
                ? "৩ পয়েন্টার!"
                : "3-POINTER!"
              : bn
                ? "সুপার রেইড!"
                : "SUPER RAID!",
        subtitle: `${teamName} · ${g.homeScore} - ${g.awayScore}`,
        triggeredAt: Date.now(),
        durationMs: 4000
      };
    }

    next.revision = this.state.revision + 1;
    next.undoDepth = this.countUndo();
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  controlClock(action: "start" | "pause" | "reset" | "set", seconds?: number): SportsState {
    const next = structuredClone(this.state);
    const g = next.generic;
    const now = Date.now();

    if (action === "start" && !g.clockRunning) {
      g.clockRunning = true;
      g.clockStartedAt = now;
    } else if (action === "pause" && g.clockRunning) {
      const elapsed = Math.floor((now - g.clockStartedAt) / 1000);
      g.clockSeconds = Math.max(0, g.clockSeconds + elapsed);
      g.clockRunning = false;
      g.clockStartedAt = 0;
    } else if (action === "reset") {
      g.clockSeconds = 0;
      g.clockRunning = false;
      g.clockStartedAt = 0;
    } else if (action === "set" && typeof seconds === "number") {
      g.clockSeconds = Math.max(0, Math.round(seconds));
      g.clockStartedAt = g.clockRunning ? now : 0;
    }

    next.revision = this.state.revision + 1;
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  recordTournamentResult(params: {
    homeTeam: string;
    awayTeam: string;
    winner: "home" | "away" | "draw";
    homeNrrDelta?: number;
    awayNrrDelta?: number;
  }): SportsState {
    this.pushUndoSnapshot();
    const next = structuredClone(this.state);
    const table = next.tournament.pointsTable;
    const winPts = next.sport === "football" ? 3 : 2;

    const getOrAdd = (teamName: string) => {
      const clean = sanitizeText(teamName, 60);
      let row = table.find((r) => r.teamName === clean);
      if (!row) {
        row = { teamName: clean, played: 0, won: 0, lost: 0, draw: 0, points: 0, nrrOrGd: 0 };
        table.push(row);
      }
      return row;
    };

    const h = getOrAdd(params.homeTeam);
    const a = getOrAdd(params.awayTeam);
    h.played += 1;
    a.played += 1;

    if (params.winner === "home") {
      h.won += 1;
      h.points += winPts;
      a.lost += 1;
    } else if (params.winner === "away") {
      a.won += 1;
      a.points += winPts;
      h.lost += 1;
    } else {
      h.draw += 1;
      a.draw += 1;
      h.points += 1;
      a.points += 1;
    }

    h.nrrOrGd = Number((h.nrrOrGd + (params.homeNrrDelta ?? 0)).toFixed(2));
    a.nrrOrGd = Number((a.nrrOrGd + (params.awayNrrDelta ?? 0)).toFixed(2));

    table.sort((x, y) => y.points - x.points || y.nrrOrGd - x.nrrOrGd);
    next.revision = this.state.revision + 1;
    next.undoDepth = this.countUndo();
    this.state = next;
    this.persist();
    this.emit();
    return this.state;
  }

  undo(): SportsState {
    const row = this.db.db
      .prepare("SELECT id, state_json FROM sports_undo WHERE brand_id = ? ORDER BY id DESC LIMIT 1")
      .get(this.brandId) as { id: number; state_json: string } | undefined;

    if (!row) return this.state;
    const prev = SportsStateSchema.parse(JSON.parse(row.state_json));
    this.db.db.prepare("DELETE FROM sports_undo WHERE id = ?").run(row.id);

    this.state = {
      ...prev,
      brandId: this.brandId,
      revision: this.state.revision + 1,
      undoDepth: this.countUndo()
    };
    this.persist();
    this.emit();
    return this.state;
  }

  resetMatch(): SportsState {
    this.pushUndoSnapshot();
    const fresh = createDefaultSportsState(this.brandId);
    fresh.sport = this.state.sport;
    fresh.designId = this.state.designId;
    fresh.language = this.state.language;
    fresh.homeTeam = structuredClone(this.state.homeTeam);
    fresh.awayTeam = structuredClone(this.state.awayTeam);
    fresh.tournament = structuredClone(this.state.tournament);
    fresh.cricket.runs = 0;
    fresh.cricket.wickets = 0;
    fresh.cricket.balls = 0;
    fresh.cricket.thisOver = [];
    fresh.cricket.battingCard = [];
    fresh.cricket.bowlingCard = [];
    fresh.generic.homeScore = 0;
    fresh.generic.awayScore = 0;
    fresh.generic.homeSets = 0;
    fresh.generic.awaySets = 0;
    fresh.generic.clockSeconds = 0;
    fresh.generic.clockRunning = false;
    fresh.revision = this.state.revision + 1;
    fresh.undoDepth = this.countUndo();
    this.state = fresh;
    this.persist();
    this.emit();
    return this.state;
  }

  dispose(): void {
    if (this.replayClearTimer) clearTimeout(this.replayClearTimer);
  }

  private swapStrikeInternal(c: SportsState["cricket"]): void {
    [c.strikerName, c.nonStrikerName] = [c.nonStrikerName, c.strikerName];
    [c.strikerRuns, c.nonStrikerRuns] = [c.nonStrikerRuns, c.strikerRuns];
    [c.strikerBalls, c.nonStrikerBalls] = [c.nonStrikerBalls, c.strikerBalls];
  }

  private pushUndoSnapshot(): void {
    this.db.db
      .prepare("INSERT INTO sports_undo (brand_id, state_json, created_at) VALUES (?, ?, ?)")
      .run(this.brandId, JSON.stringify(this.state), Date.now());
    this.db.db
      .prepare(
        `DELETE FROM sports_undo WHERE brand_id = ? AND id NOT IN (
          SELECT id FROM sports_undo WHERE brand_id = ? ORDER BY id DESC LIMIT ?
        )`
      )
      .run(this.brandId, this.brandId, MAX_SPORTS_UNDO);
  }

  private countUndo(): number {
    const row = this.db.db
      .prepare("SELECT COUNT(*) as total FROM sports_undo WHERE brand_id = ?")
      .get(this.brandId) as { total: number } | undefined;
    return Number(row?.total ?? 0);
  }

  private loadOrInit(brandId: string): SportsState {
    const row = this.db.db
      .prepare("SELECT state_json FROM sports_state WHERE brand_id = ?")
      .get(brandId) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = SportsStateSchema.parse(JSON.parse(row.state_json));
        return { ...parsed, brandId, undoDepth: this.countUndo() };
      } catch {
        // Fallback to clean defaults
      }
    }
    const fresh = createDefaultSportsState(brandId);
    this.state = fresh;
    this.persist();
    return fresh;
  }

  private persist(): void {
    this.db.db
      .prepare("INSERT OR REPLACE INTO sports_state (brand_id, state_json, updated_at) VALUES (?, ?, ?)")
      .run(this.brandId, JSON.stringify(this.state), Date.now());
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
