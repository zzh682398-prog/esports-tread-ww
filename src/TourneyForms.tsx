import { useState, type ChangeEvent } from "react";
import { parsePrizePoolNumber, type Tourney } from "./TourneyOps";

import { TIERS, TIER_THEME, type Tier } from "./tierTheme";

type CreateF = { title: string; mode: string; fee: string; prize: string; maxSlots: string; time: string; roomId: string; roomPass: string };

async function readOptionalLogo(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result || ""));
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const el = new Image();
    el.onload = () => res(el);
    el.onerror = rej;
    el.src = rawUrl;
  });
  const scale = Math.min(1, 240 / Math.max(1, img.width));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  const out = c.toDataURL("image/jpeg", 0.7);
  return out.length < rawUrl.length ? out : rawUrl;
}

export function HostCreateForm({
  f,
  setF,
  hostTier,
  setHostTier,
  hostPin,
  setHostPin,
  prizeDist,
  setPrizeDist,
  needsApproval = false,
  onCreate,
}: {
  f: CreateF;
  setF: (v: CreateF) => void;
  hostTier: Tier;
  setHostTier: (v: Tier) => void;
  hostPin: string;
  setHostPin: (v: string) => void;
  prizeDist: Record<string, string>;
  setPrizeDist: (v: Record<string, string>) => void;
  needsApproval?: boolean;
  onCreate: () => void;
}) {
  const [showSplits, setShowSplits] = useState(true);
  const set = (k: keyof CreateF, v: string) => setF({ ...f, [k]: v });
  const totalPool = parsePrizePoolNumber(f.prize);
  const allocated = Array.from({ length: 12 }, (_, i) => Math.max(0, Math.floor(Number(prizeDist[String(i + 1)] || 0)))).reduce((a, b) => a + b, 0);
  const overBudget = totalPool > 0 && allocated > totalPool;

  return (
    <div
      className="guide-card"
      style={{
        display: "grid",
        gap: 9,
        background: "linear-gradient(160deg, rgba(14,24,18,0.97), rgba(7,12,10,0.99))",
        border: "1px solid rgba(57,255,20,0.38)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b style={{ fontSize: 14, color: "#6ee7b7" }}>Create Tournament</b>
        <span
          style={{
            fontSize: 10,
            fontWeight: 900,
            padding: "3px 9px",
            borderRadius: 999,
            background: TIER_THEME[hostTier].bg,
            border: `1px solid ${TIER_THEME[hostTier].bd}`,
            color: TIER_THEME[hostTier].fg,
          }}
        >
          ★ {TIER_THEME[hostTier].label}
        </span>
      </div>

      <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Tournament Title" />

      <div style={{ display: "grid", gap: 5 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: "#94a3b8", letterSpacing: "0.04em" }}>
          SELECT TIER
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
          {TIERS.map((tier) => {
            const tv = TIER_THEME[tier];
            const active = hostTier === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setHostTier(tier)}
                style={{
                  padding: "8px 4px",
                  borderRadius: 11,
                  border: `1.5px solid ${active ? tv.accent : "rgba(255,255,255,0.12)"}`,
                  background: active ? tv.bg : "rgba(255,255,255,0.04)",
                  color: active ? tv.fg : "#cbd5e1",
                  boxShadow: active ? tv.glow : "none",
                  cursor: "pointer",
                  display: "grid",
                  gap: 1,
                  justifyItems: "center",
                }}
              >
                <span style={{ fontSize: 11.5, fontWeight: 900 }}>★ {tier}</span>
                <span style={{ fontSize: 8.5, fontWeight: 700, opacity: active ? 0.95 : 0.65 }}>
                  {tv.subtitle.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <select value={f.mode} onChange={(e) => set("mode", e.target.value)}>
          <option>Solo</option>
          <option>Duo</option>
          <option>Squad</option>
        </select>
        <input type="number" value={f.fee} onChange={(e) => set("fee", e.target.value)} placeholder="Fee (0 = Free)" />
        <input value={f.prize} onChange={(e) => set("prize", e.target.value)} placeholder="Total Prize Pool (৳)" />
        <input type="number" value={f.maxSlots} onChange={(e) => set("maxSlots", e.target.value)} placeholder="Max Slots" />
        <input value={f.time} onChange={(e) => set("time", e.target.value)} placeholder="Time" />
        <input value={f.roomId} onChange={(e) => set("roomId", e.target.value)} placeholder="Room ID" />
        <input value={f.roomPass} onChange={(e) => set("roomPass", e.target.value)} placeholder="Room Pass" />
        <input type="password" value={hostPin} onChange={(e) => setHostPin(e.target.value)} placeholder="Host Pass" />
      </div>

      {/* Compact #1–#12 Prize Distribution */}
      <div
        style={{
          borderRadius: 11,
          padding: "8px 9px",
          background: "linear-gradient(155deg, rgba(250,204,21,0.09), rgba(15,23,42,0.7))",
          border: `1px solid ${overBudget ? "rgba(248,113,113,0.55)" : "rgba(250,204,21,0.3)"}`,
          display: "grid",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            onClick={() => setShowSplits((v) => !v)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "#fde047",
              fontSize: 10.5,
              fontWeight: 900,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            🏆 PRIZE #1–#12 {showSplits ? "▾" : "▸"}
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 900,
                padding: "2px 7px",
                borderRadius: 999,
                background: overBudget ? "rgba(239,68,68,0.2)" : "rgba(16,185,129,0.18)",
                color: overBudget ? "#fca5a5" : "#6ee7b7",
              }}
            >
              ৳{allocated}{totalPool > 0 ? ` / ৳${totalPool}` : ""}
            </span>
            {allocated > 0 && (
              <button
                type="button"
                onClick={() => setPrizeDist({})}
                style={{
                  background: "none",
                  border: "none",
                  color: "#94a3b8",
                  fontSize: 9.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {showSplits && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 5 }}>
            {Array.from({ length: 12 }, (_, i) => {
              const rank = String(i + 1);
              const val = prizeDist[rank] || "";
              const rankCol = i === 0 ? "#fde047" : i === 1 ? "#e2e8f0" : i === 2 ? "#fdba74" : "#94a3b8";
              return (
                <label
                  key={rank}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "3px 5px",
                    borderRadius: 7,
                    background: "rgba(4,9,7,0.75)",
                    border: `1px solid ${Number(val) > 0 ? "rgba(250,204,21,0.42)" : "rgba(255,255,255,0.09)"}`,
                    fontSize: 9.5,
                  }}
                >
                  <b style={{ color: rankCol, fontSize: 9, minWidth: 18 }}>#{rank}</b>
                  <input
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => setPrizeDist({ ...prizeDist, [rank]: e.target.value })}
                    placeholder="৳0"
                    style={{
                      width: "100%",
                      minWidth: 0,
                      padding: "2px 2px",
                      border: "none",
                      background: "transparent",
                      color: "#f8fafc",
                      fontSize: 10,
                      fontWeight: 800,
                      outline: "none",
                    }}
                  />
                </label>
              );
            })}
          </div>
        )}
        {overBudget && (
          <div style={{ fontSize: 9.5, fontWeight: 800, color: "#fca5a5" }}>
            Allocated prize Total Prize Pool (৳{totalPool}) er cheye beshi!
          </div>
        )}
      </div>

      <button type="button" className="button-submit" onClick={onCreate} disabled={overBudget}>
        {needsApproval
          ? `Submit ${TIER_THEME[hostTier].label} for Approval`
          : `Create ${TIER_THEME[hostTier].label} Match`}
      </button>
    </div>
  );
}

                                                                                                                                                                  export function ManualJoinForm({ t, onClose, onErr, onConfirm }: { t: Tourney; onClose: () => void; onErr: (m: string) => void; onConfirm: (team: string, players: string[], logo?: string) => void }) {
                                                                                                                                                                    const [team, setTeam] = useState("");
                                                                                                                                                                      const [p, setP] = useState(["", "", "", "", ""]);
                                                                                                                                                                        const [logo, setLogo] = useState("");

                                                                                                                                                                          const onPickLogo = async (e: ChangeEvent<HTMLInputElement>) => {
                                                                                                                                                                              const file = e.target.files?.[0];
                                                                                                                                                                                  e.target.value = "";
                                                                                                                                                                                      if (!file) return;
                                                                                                                                                                                          const compressed = await readOptionalLogo(file);
                                                                                                                                                                                              if (compressed.length > 350_000) {
                                                                                                                                                                                                    onErr("লোগো ফাইল একটু ছোট দিন (ঐচ্ছিক)।");
                                                                                                                                                                                                          return;
                                                                                                                                                                                                              }
                                                                                                                                                                                                                  setLogo(compressed);
                                                                                                                                                                                                                    };

                                                                                                                                                                                                                      const submit = () => {
                                                                                                                                                                                                                          const clean = p.map((x) => x.trim()).filter(Boolean);
                                                                                                                                                                                                                              if (!team.trim() || clean.length < 1) return onErr("Team ও কমপক্ষে ১ জন প্লেয়ার দিন");
                                                                                                                                                                                                                                  onConfirm(team.trim(), clean, logo);
                                                                                                                                                                                                                                      onClose();
                                                                                                                                                                                                                                        };

                                                                                                                                                                                                                                          return (
                                                                                                                                                                                                                                              <div className="guide-card" style={{ display: "grid", gap: 6 }}>
                                                                                                                                                                                                                                                    <b>Join "{t.title}" (5-Player Form)</b>
                                                                                                                                                                                                                                                          <input value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Team Name" />
                                                                                                                                                                                                                                                                {p.map((v, i) => <input key={i} value={v} onChange={(e) => { const n = [...p]; n[i] = e.target.value; setP(n); }} placeholder={`Player ${i + 1} IGN`} />)}

                                                                                                                                                                                                                                                                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12 }}>
                                                                                                                                                                                                                                                                              <label className="logout-btn" style={{ cursor: "pointer", padding: "4px 8px" }}>
                                                                                                                                                                                                                                                                                        Logo (Optional)
                                                                                                                                                                                                                                                                                                  <input type="file" accept="image/*" onChange={onPickLogo} style={{ display: "none" }} />
                                                                                                                                                                                                                                                                                                          </label>
                                                                                                                                                                                                                                                                                                                  {logo ? (
                                                                                                                                                                                                                                                                                                                            <>
                                                                                                                                                                                                                                                                                                                                        <img src={logo} alt="team logo" style={{ width: 28, height: 28, borderRadius: 6, objectFit: "cover" }} />
                                                                                                                                                                                                                                                                                                                                                    <button type="button" className="logout-btn" onClick={() => setLogo("")}>Remove</button>
                                                                                                                                                                                                                                                                                                                                                              </>
                                                                                                                                                                                                                                                                                                                                                                      ) : (
                                                                                                                                                                                                                                                                                                                                                                                <small style={{ opacity: 0.7 }}>না দিলেও চলবে</small>
                                                                                                                                                                                                                                                                                                                                                                                        )}
                                                                                                                                                                                                                                                                                                                                                                                              </div>

                                                                                                                                                                                                                                                                                                                                                                                                    <div style={{ display: "flex", gap: 6 }}>
                                                                                                                                                                                                                                                                                                                                                                                                            <button type="button" className="button-submit" onClick={submit}>Confirm Join</button>
                                                                                                                                                                                                                                                                                                                                                                                                                    <button type="button" className="logout-btn" onClick={onClose}>Cancel</button>
                                                                                                                                                                                                                                                                                                                                                                                                                          </div>
                                                                                                                                                                                                                                                                                                                                                                                                                              </div>
                                                                                                                                                                                                                                                                                                                                                                                                                                );
                                                                                                                                                                                                                                                                                                                                                                                                                                }