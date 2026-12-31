import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { adjustUserCoinsWithHistory } from "./coinAdminApi";
import { db } from "./firebase";
import { canAdjustCoins, type StaffRole } from "./modService";
import { sendUserNotification } from "./notificationService";

interface Props {
  actor: { email: string; name: string; role: StaffRole };
  onDone: (msg: string) => void;
}

export default function UserCoinAdjustCard({ actor, onDone }: Props) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Array<Record<string, any>>>([]);
  const [wallets, setWallets] = useState<Record<string, number>>({});
  const [selectedKey, setSelectedKey] = useState("");
  const [amt, setAmt] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const allowed = canAdjustCoins(actor.role);

  useEffect(() => {
    if (!allowed) return;
    const u1 = onSnapshot(collection(db, "users"), (s) =>
      setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const u2 = onSnapshot(collection(db, "coinWallets"), (s) => {
      const map: Record<string, number> = {};
      s.docs.forEach((d) => {
        map[d.id.toLowerCase()] = Number(d.data()?.coins) || 0;
      });
      setWallets(map);
    });
    return () => {
      u1();
      u2();
    };
  }, [allowed]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return users
      .map((u) => {
        const key = String(u.email || u.username || u.name || u.id || "").trim().toLowerCase();
        const name = String(u.name || u.username || u.email || u.id || "").trim();
        return { key, name, coins: wallets[key] ?? 0 };
      })
      .filter((u) => u.key && (u.name.toLowerCase().includes(q) || u.key.includes(q)))
      .slice(0, 6);
  }, [query, users, wallets]);

  useEffect(() => {
    if (matches.length > 0 && !selectedKey) setSelectedKey(matches[0].key);
  }, [matches, selectedKey]);

  const activeProfile = useMemo(() => {
    const k = (selectedKey || query).trim().toLowerCase();
    if (!k) return null;
    return matches.find((m) => m.key === k) || matches[0] || { key: k, name: k, coins: wallets[k] ?? 0 };
  }, [selectedKey, query, matches, wallets]);

  if (!allowed) return null;

  const runAdjust = async (sign: 1 | -1) => {
    const raw = Math.abs(Math.floor(Number(amt) || 0));
    if (!activeProfile?.key || raw <= 0 || busy) return;
    setBusy(true);
    try {
      const res = await adjustUserCoinsWithHistory({
        actor,
        targetKey: activeProfile.key,
        targetName: activeProfile.name,
        deltaCoins: sign * raw,
        reason,
      });
      await sendUserNotification({
        toKey: activeProfile.key,
        toName: activeProfile.name,
        type: "admin",
        title: sign > 0 ? `🪙 Coins Added: +${raw}` : `🪙 Coins Deducted: -${raw}`,
        body: `${actor.name} (${actor.role.toUpperCase()}) আপনার coin wallet-এ ${sign > 0 ? "+" : "-"}${raw} coins adjust করেছেন${reason.trim() ? ` (${reason.trim()})` : ""}। নতুন balance: ${res.nextCoins}`,
        fromName: actor.name,
        fromRole: actor.role,
      });
      setAmt("");
      setReason("");
      onDone(`${activeProfile.name}: ${sign > 0 ? "+" : "-"}${raw} coins (Now: ${res.nextCoins})`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="guide-card" style={{ display: "grid", gap: 6, fontSize: 12 }}>
      <small style={{ color: "#39ff14", fontWeight: 900 }}>
        🪙 Coin Adjust (MOD & OWNER • + যোগ, - কাটাকাটি)
      </small>
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelectedKey("");
        }}
        placeholder="Type user name or email..."
      />

      {matches.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {matches.map((m) => (
            <button
              key={m.key}
              type="button"
              className={activeProfile?.key === m.key ? "button-submit" : "logout-btn"}
              onClick={() => setSelectedKey(m.key)}
            >
              {m.name} ({m.coins} 🪙)
            </button>
          ))}
        </div>
      )}

      {activeProfile && (
        <div
          style={{
            padding: 8,
            borderRadius: 8,
            background: "rgba(57,255,20,0.06)",
            border: "1px solid rgba(57,255,20,0.25)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <strong style={{ color: "#39ff14" }}>{activeProfile.name}</strong>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>{activeProfile.key}</div>
          </div>
          <strong style={{ fontSize: 13 }}>🪙 {activeProfile.coins}</strong>
        </div>
      )}

      <input type="number" min={1} value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Coin amount (e.g. 50)" />
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (e.g. Missed coin / Bonus / Penalty)" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button type="button" className="button-submit" disabled={busy} onClick={() => runAdjust(1)}>
          + Send Coins
        </button>
        <button
          type="button"
          className="logout-btn"
          disabled={busy}
          style={{ color: "#fda4af", borderColor: "rgba(251,113,133,0.4)" }}
          onClick={() => runAdjust(-1)}
        >
          - Deduct Coins
        </button>
      </div>
    </div>
  );
}