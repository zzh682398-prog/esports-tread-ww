import { useEffect, useMemo, useState } from "react";
import { addDoc, collection, doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { canAdjustRealMoney, OWNER_EMAIL, resolveStaffRole, type StaffRole } from "./modService";
import { sendUserNotification } from "./notificationService";

type Props = {
  user: { name: string; username?: string; email?: string; isAdmin?: boolean };
  onDone: (msg: string) => void;
};
const norm = (s?: string) => String(s || "").trim().toLowerCase();

export default function UserWalletAdjustCard({ user, onDone }: Props) {
  const [role, setRole] = useState<StaffRole>("user");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Array<Record<string, any>>>([]);
  const [wallets, setWallets] = useState<Record<string, number>>({});
  const [selectedKey, setSelectedKey] = useState("");
  const [amt, setAmt] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  // STRICTLY OWNER ONLY — Moderator, Admin, and Host CANNOT adjust real money
  const isOwner = role === "owner" || norm(user.email) === norm(OWNER_EMAIL);
  const canAdjust = isOwner && canAdjustRealMoney("owner");

  useEffect(() => {
    resolveStaffRole(user as any).then(setRole);
  }, [user]);

  useEffect(() => {
    if (!canAdjust) return;
    const u1 = onSnapshot(collection(db, "users"), (s) =>
      setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const u2 = onSnapshot(collection(db, "wallets"), (s) => {
      const map: Record<string, number> = {};
      s.docs.forEach((d) => {
        map[norm(d.id)] = Number(d.data()?.balance) || 0;
      });
      setWallets(map);
    });
    return () => {
      u1();
      u2();
    };
  }, [canAdjust]);

  const matches = useMemo(() => {
    const q = norm(query);
    if (!q) return [];
    return users
      .map((u) => {
        const key = norm(u.email || u.username || u.name || u.id);
        const name = String(u.name || u.username || u.email || u.id || "").trim();
        return { key, name, balance: wallets[key] ?? 0 };
      })
      .filter((u) => u.key && (u.name.toLowerCase().includes(q) || u.key.includes(q)))
      .slice(0, 6);
  }, [query, users, wallets]);

  useEffect(() => {
    if (matches.length > 0 && !selectedKey) setSelectedKey(matches[0].key);
  }, [matches, selectedKey]);

  const active = useMemo(() => {
    const k = norm(selectedKey || query);
    return k
      ? matches.find((m) => m.key === k) || matches[0] || { key: k, name: k, balance: wallets[k] ?? 0 }
      : null;
  }, [selectedKey, query, matches, wallets]);

  if (!canAdjust) return null;

  const runAdjust = async (sign: 1 | -1) => {
    const raw = Math.abs(Number(amt) || 0);
    if (!active?.key || raw <= 0 || busy) return;
    setBusy(true);
    try {
      const wRef = doc(db, "wallets", active.key);
      const snap = await getDoc(wRef);
      const prevBal = snap.exists() ? Number(snap.data()?.balance) || 0 : 0;
      const nextBal = Math.max(0, prevBal + sign * raw);
      const note = reason.trim() || (sign > 0 ? "Owner balance add" : "Owner balance deduct");
      const at = Date.now();
      await setDoc(
        wRef,
        {
          balance: nextBal,
          user: active.name,
          lastNote: `${sign > 0 ? "+" : "-"}৳${raw} (${note})`,
          updatedAt: at,
        },
        { merge: true }
      );
      const action = sign > 0 ? "WALLET_BALANCE_ADD" : "WALLET_BALANCE_DEDUCT";
      const detail = `${active.name} (${active.key}): ${sign > 0 ? "+" : "-"}৳${raw} -> ৳${nextBal} [${note}]`;
      await addDoc(collection(db, "walletLogs"), {
        actor: `${user.name} (owner)`,
        action,
        detail,
        targetKey: active.key,
        amount: sign * raw,
        reason: note,
        at,
      }).catch(() => {});
      await addDoc(collection(db, "tourneyHistory"), {
        eventType: "WALLET_LOG",
        tourneyTitle: action,
        prizePool: detail,
        detail,
        targetKey: active.key,
        amount: sign * raw,
        byName: user.name,
        byEmail: norm(user.email),
        byRole: "owner",
        at,
      }).catch(() => {});
      await sendUserNotification({
        toKey: active.key,
        toName: active.name,
        type: "admin",
        title: sign > 0 ? `💰 Wallet Credited: +৳${raw}` : `💸 Wallet Deducted: -৳${raw}`,
        body: `Owner ${user.name} আপনার wallet-এ ${sign > 0 ? "+" : "-"}৳${raw} adjust করেছেন (${note})। নতুন balance: ৳${nextBal}`,
        fromName: user.name,
        fromRole: "owner",
      });
      setAmt("");
      setReason("");
      onDone(`${active.name}: ${sign > 0 ? "+" : "-"}৳${raw} (New Balance: ৳${nextBal})`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="guide-card"
      style={{
        display: "grid",
        gap: 6,
        fontSize: 12,
        borderColor: "rgba(250,204,21,0.5)",
      }}
    >
      <small style={{ color: "#fde047", fontWeight: 900 }}>
        👑 Real Money / Wallet Adjust (OWNER ONLY • + যোগ, - কাটাকাটি)
      </small>
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelectedKey("");
        }}
        placeholder="Search user name, username, or email..."
      />
      {matches.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {matches.map((m) => (
            <button
              key={m.key}
              type="button"
              className={active?.key === m.key ? "button-submit" : "logout-btn"}
              onClick={() => setSelectedKey(m.key)}
            >
              {m.name} (৳{m.balance})
            </button>
          ))}
        </div>
      )}
      {active && (
        <div
          style={{
            padding: 8,
            borderRadius: 8,
            background: "rgba(250,204,21,0.08)",
            border: "1px solid rgba(250,204,21,0.35)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <strong style={{ color: "#fde047" }}>{active.name}</strong>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>{active.key}</div>
          </div>
          <strong style={{ fontSize: 13, color: "#f8fafc" }}>৳{active.balance}</strong>
        </div>
      )}
      <input
        type="number"
        min={1}
        value={amt}
        onChange={(e) => setAmt(e.target.value)}
        placeholder="Amount in ৳ (e.g. 100)"
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (e.g. Refund / Penalty / Bonus)"
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button type="button" className="button-submit" disabled={busy} onClick={() => runAdjust(1)}>
          + Add Balance
        </button>
        <button
          type="button"
          className="logout-btn"
          disabled={busy}
          style={{ color: "#fda4af", borderColor: "rgba(251,113,133,0.4)" }}
          onClick={() => runAdjust(-1)}
        >
          - Deduct Balance
        </button>
      </div>
    </div>
  );
}