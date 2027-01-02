import { useState, type FormEvent } from "react";
import {
  applyActionCode,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { collection, doc, getDocs, setDoc } from "firebase/firestore";
import { X } from "lucide-react";
import { auth, db } from "./firebase";
import { OWNER_EMAIL, OWNER_PASS } from "./modService";

export type UserAcc = { name: string; username: string; email: string; password: string };
type Props = {
  users: UserAcc[];
  onRegister: (u: UserAcc) => void;
  onLogin: (u: UserAcc) => void;
  onClose?: () => void;
  reason?: string;
};

const norm = (s: string) => s.trim().toLowerCase();
const toSlug = (s: string) => s.trim().toLowerCase().replace(/\s+/g, "_");

function cleanErr(err: any, mode: "login" | "signup" | "reset" | "verify"): string {
  const c = String(err?.code || "");
  if (mode === "login") return c === "auth/invalid-email" ? "Email সঠিক নয়।" : "Email বা Password সঠিক নয়।";
  if (mode === "reset") {
    if (c === "auth/invalid-email") return "Email সঠিক নয়।";
    if (c === "auth/user-not-found") return "এই Email দিয়ে কোনো অ্যাকাউন্ট নেই।";
    return "রিসেট লিংক পাঠানো যায়নি।";
  }
  if (mode === "verify") return "ভেরিফিকেশন কোড সঠিক নয় বা মেয়াদ শেষ হয়েছে।";
  if (c === "auth/email-already-in-use") return "এই Email দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে।";
  if (c === "auth/invalid-email") return "Email সঠিক নয়।";
  if (c === "auth/weak-password") return "Password অন্তত ৬ অক্ষরের হতে হবে।";
  return "অ্যাকাউন্ট তৈরি করা যায়নি।";
}

export default function AuthView({ users, onRegister, onLogin, onClose, reason }: Props) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [okMsg, setOkMsg] = useState("");

  async function isNameTaken(targetName: string) {
    const clean = norm(targetName);
    if (users.some((u) => norm(u.name) === clean)) return true;
    const snap = await getDocs(collection(db, "users")).catch(() => null);
    return snap
      ? snap.docs.some(
          (d) =>
            norm(
              (d.data() as { name?: string; nameLower?: string }).nameLower ||
                (d.data() as { name?: string }).name ||
                ""
            ) === clean
        )
      : false;
  }

  async function onReset() {
    setMsg("");
    setOkMsg("");
    if (!email.trim()) return setMsg("Email দিন।");
    if (!auth) return setMsg("Auth ready নয়।");
    try {
      setBusy(true);
      await sendPasswordResetEmail(auth, email.trim());
      setOkMsg("আপনার Gmail-এ Password Reset লিংক পাঠানো হয়েছে।");
    } catch (e: any) {
      setMsg(cleanErr(e, "reset"));
    } finally {
      setBusy(false);
    }
  }

  async function onVerifyCode() {
    setMsg("");
    setOkMsg("");
    if (!code.trim()) return setMsg("ভেরিফিকেশন কোড পেস্ট করুন।");
    if (!auth) return setMsg("Auth ready নয়।");
    try {
      setBusy(true);
      await applyActionCode(auth, code.trim());
      setOkMsg("Gmail ভেরিফাই সম্পন্ন হয়েছে।");
    } catch (e: any) {
      setMsg(cleanErr(e, "verify"));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setOkMsg("");
    if (mode === "forgot") return onReset();

    const nClean = name.trim();
    const eClean = email.trim();
    const pClean = password.trim();
    if (!eClean || !pClean) return setMsg("Email এবং Password দিন।");
    if (!auth) return setMsg("Auth ready নয়।");
    if (mode === "signup") {
      if (!nClean) return setMsg("Name দিন।");
      if (await isNameTaken(nClean)) return setMsg("এই Name দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে।");
    }

    try {
      setBusy(true);
      if (mode === "signup") {
        const res = await createUserWithEmailAndPassword(auth, eClean, pClean);
        await updateProfile(res.user, { displayName: nClean }).catch(() => {});
        await sendEmailVerification(res.user).catch(() => {});
        const uSlug = toSlug(nClean);
        await setDoc(
          doc(db, "users", norm(eClean)),
          { name: nClean, nameLower: norm(nClean), username: uSlug, email: eClean },
          { merge: true }
        ).catch(() => {});
        setOkMsg("Gmail-এ ভেরিফিকেশন লিংক পাঠানো হয়েছে।");
        onRegister({ name: nClean, username: uSlug, email: eClean, password: "" });
      } else {
        const isOwner = norm(eClean) === norm(OWNER_EMAIL) && pClean === OWNER_PASS;
        let res;
        try {
          res = await signInWithEmailAndPassword(auth, eClean, pClean);
        } catch (loginErr: any) {
          if (isOwner && loginErr?.code === "auth/user-not-found") {
            res = await createUserWithEmailAndPassword(auth, OWNER_EMAIL, OWNER_PASS);
            await updateProfile(res.user, { displayName: "OWNER" }).catch(() => {});
          } else throw loginErr;
        }
        const em = norm(res.user.email || eClean);
        const matched = users.find((u) => norm(u.email) === em);
        const finalName = isOwner
          ? "OWNER"
          : matched?.name || res.user.displayName || em.split("@")[0] || "Player";
        const uSlug = matched?.username || toSlug(finalName);
        await setDoc(
          doc(db, "users", em),
          {
            name: finalName,
            nameLower: norm(finalName),
            username: uSlug,
            email: em,
            ...(isOwner ? { role: "owner" } : {}),
          },
          { merge: true }
        ).catch(() => {});
        onLogin({ name: finalName, username: uSlug, email: em, password: "" });
      }
    } catch (err: any) {
      setMsg(cleanErr(err, mode === "signup" ? "signup" : "login"));
    } finally {
      setBusy(false);
    }
  }

  const switchMode = (next: "login" | "signup" | "forgot") => {
    setMsg("");
    setOkMsg("");
    setMode(next);
  };

  const labelStyle = {
    fontSize: 12,
    fontWeight: 700,
    color: "#cbd5e1",
    marginBottom: 4,
    display: "block",
  } as const;

  const inputWrapStyle = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: 46,
    padding: "0 13px",
    borderRadius: 12,
    background: "#0b0f0e",
    border: "1px solid rgba(255,255,255,0.16)",
  } as const;

  const inputStyle = {
    flex: 1,
    minWidth: 0,
    background: "transparent",
    border: "none",
    outline: "none",
    color: "#f8fafc",
    fontSize: 13.5,
  } as const;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 3000,
        background: "#000000",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        overflowY: "auto",
      }}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login"
          style={{
            position: "fixed",
            top: 16,
            right: 16,
            width: 38,
            height: 38,
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.22)",
            background: "rgba(255,255,255,0.08)",
            color: "#f8fafc",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
            zIndex: 3010,
          }}
        >
          <X size={18} />
        </button>
      )}

      <form
        onSubmit={handleSubmit}
        style={{
          width: "min(410px, 100%)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: "26px 22px 22px",
          borderRadius: 22,
          background: "linear-gradient(165deg, #0b110f 0%, #050707 100%)",
          border: "1px solid rgba(57,255,20,0.28)",
          boxShadow: "0 24px 70px rgba(0,0,0,0.9), 0 0 36px rgba(57,255,20,0.08)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: "0.08em", color: "#39ff14" }}>
            ESPORT TREAD
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#f8fafc", marginTop: 4 }}>
            {mode === "signup"
              ? "Create Account"
              : mode === "forgot"
                ? "Reset Password"
                : "Sign In"}
          </div>
          {reason && (
            <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 4, lineHeight: 1.4 }}>
              {reason}
            </div>
          )}
        </div>

        {mode === "signup" && (
          <div>
            <label style={labelStyle}>
              Name <span style={{ color: "#f87171" }}>*</span>
            </label>
            <div style={inputWrapStyle}>
              <input
                type="text"
                style={inputStyle}
                placeholder="Enter your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 3 }}>
              আপনি এটা চাইলেও পরিবর্তন করতে পারবেন না
            </div>
          </div>
        )}

        <div>
          <label style={labelStyle}>
            Email <span style={{ color: "#f87171" }}>*</span>
          </label>
          <div style={inputWrapStyle}>
            <input
              type="email"
              style={inputStyle}
              placeholder="Enter your Gmail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {mode === "signup" && (
            <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 3 }}>
              সঠিক Gmail দিন, ভেরিফিকেশন লিংক/কোড পাঠানো হবে
            </div>
          )}
        </div>

        {mode !== "forgot" && (
          <div>
            <label style={labelStyle}>
              Password <span style={{ color: "#f87171" }}>*</span>
            </label>
            <div style={inputWrapStyle}>
              <input
                type={showPass ? "text" : "password"}
                style={inputStyle}
                placeholder="Enter your Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#39ff14",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {showPass ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}

        {mode === "signup" && (
          <div>
            <label style={labelStyle}>Verification Code</label>
            <div style={inputWrapStyle}>
              <input
                type="text"
                style={inputStyle}
                placeholder="Paste verification code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button
                type="button"
                disabled={busy}
                onClick={onVerifyCode}
                style={{
                  padding: "5px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(57,255,20,0.45)",
                  background: "rgba(57,255,20,0.12)",
                  color: "#86efac",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Verify
              </button>
            </div>
          </div>
        )}

        {msg && <p style={{ margin: 0, fontSize: 12, color: "#f87171", fontWeight: 600 }}>{msg}</p>}
        {okMsg && <p style={{ margin: 0, fontSize: 12, color: "#4ade80", fontWeight: 600 }}>{okMsg}</p>}

        {mode === "login" && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#94a3b8" }}>
              <input type="checkbox" defaultChecked /> Remember me
            </label>
            <button
              type="button"
              onClick={() => switchMode("forgot")}
              style={{
                background: "none",
                border: "none",
                color: "#38bdf8",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Forgot password?
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          style={{
            height: 46,
            marginTop: 4,
            borderRadius: 12,
            border: "none",
            background: "linear-gradient(135deg, #39ff14 0%, #10b981 100%)",
            color: "#031107",
            fontSize: 14,
            fontWeight: 900,
            cursor: busy ? "wait" : "pointer",
          }}
        >
          {busy
            ? "Please wait..."
            : mode === "forgot"
              ? "Send Reset Link"
              : mode === "signup"
                ? "Create Account"
                : "Sign In"}
        </button>

        <div style={{ textAlign: "center", fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
          {mode === "forgot" ? (
            <button
              type="button"
              onClick={() => switchMode("login")}
              style={{
                background: "none",
                border: "none",
                color: "#39ff14",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Back to Sign In
            </button>
          ) : (
            <>
              {mode === "signup" ? "Already have an account?" : "Don't have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
                style={{
                  background: "none",
                  border: "none",
                  color: "#39ff14",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {mode === "signup" ? "Sign In" : "Create Account"}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}