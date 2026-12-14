import { blankResult, rrFrom, type Strategy } from "./contract";

/**
 * S4 Volume Profile + Smart Entry — Grok v2 SignalBuilder.
 * Hồ sơ khối lượng chỉ ước lượng bối cảnh.
 */
export const volumeProfileStrategy: Strategy = {
  meta: {
    id: "volume-profile",
    shortId: "S4",
    name: "Volume Profile · ước lượng",
    sourceNotebook: "Tool_CK_Grok_v2.ipynb",
    sourceSection: "IndicatorEngine VP + SignalBuilder.smart_entry / levels",
    philosophy:
      "EMA20 or ATR entry with estimated volume context.",
    indicators: ["POC", "VAH", "VAL", "EMA20", "ATR", "volume dry-up"],
    filters: ["min R:R 2.0", "min T1 9%", "avoid buying extended above VAH without retest"],
  },
  run(ctx) {
    const { snap, vp, dryup, cfg } = ctx;
    const close = snap.close;
    const atr = snap.atr14 ?? close * 0.025;
    let entry = close;
    let zone = "Market";
    if (snap.ema20 && close > snap.ema20 && (close - snap.ema20) / close < 0.02) {
      entry = snap.ema20;
      zone = "EMA20 support test";
    } else {
      entry = close - atr * 0.45;
      zone = "ATR dip";
    }

    const sl = Math.min(entry - 1.8 * atr, snap.support20 ?? entry - 2 * atr);
    const risk = Math.max(entry - sl, entry * 0.02);
    const tp1 = Math.max(entry * (1 + cfg.minTpPct / 100), entry + risk * 2);
    const tp2 = entry + risk * 3.2;
    const rr = rrFrom(entry, sl, tp1, ctx.cfg.costs);

    let locScore = 50;
    if (vp.position === "at_poc") locScore = 62;
    if (vp.position === "value_area") locScore = 68;
    if (vp.position === "breakout") locScore = 48;
    if (vp.position === "below_value") locScore = 35;
    if (dryup.dryup) locScore += 8;

    const reasons = [`VP ước lượng ${vp.position}`, zone];
    if (dryup.dryup) reasons.push("Volume dry-up (compression before expansion)");
    const warnings: string[] = [];
    if (rr != null && rr < cfg.minRrSwing) warnings.push(`R:R ${rr.toFixed(2)} below ${cfg.minRrSwing}`);
    if (vp.position === "breakout" && (snap.volumeRatio ?? 1) < 1.1) {
      warnings.push("Breakout without volume confirmation");
    }

    let signal: "BUY" | "WATCH" | "NO_SIGNAL" | "EXIT" = "NO_SIGNAL";
    if (vp.position === "below_value" && !snap.aboveMa50) signal = "EXIT";
    else if (
      (vp.position === "at_poc" || vp.position === "value_area") &&
      (rr ?? 0) >= cfg.minRrSwing &&
      snap.aboveMa50
    ) {
      signal = "BUY";
    } else if (vp.position !== "below_value") {
      signal = "WATCH";
    }

    return blankResult(this.meta, {
      signal,
      score: locScore,
      reasons,
      warnings,
      checks: [
        { ok: vp.position !== "below_value", text: `Location ${vp.position}` },
        { ok: (rr ?? 0) >= cfg.minRrSwing, text: `R:R ${rr ? rr.toFixed(2) : "N/A"}` },
        { ok: snap.aboveMa50, text: "Above MA50" },
        { ok: dryup.dryup, text: dryup.dryup ? "Dry-up present" : "No dry-up" },
        { ok: !warnings.some((w) => w.includes("without volume")), text: "Volume confirms location" },
      ],
      entry, sl, tp1, tp2, rr,
      extras: { poc: vp.poc, vah: vp.vah, val: vp.val, zone },
    });
  },
};

