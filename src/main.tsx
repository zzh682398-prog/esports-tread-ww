import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

class ErrorShield extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { err: e instanceof Error ? e.message : String(e) }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#070908", color: "#f2f7f4", fontFamily: "system-ui, sans-serif", padding: 16 }}>
        <div style={{ maxWidth: 460, textAlign: "center", display: "grid", gap: 10, padding: 24, borderRadius: 16, border: "1px solid rgba(239,68,68,0.5)", background: "#0e1310" }}>
          <h1 style={{ color: "#fca5a5", fontSize: 18 }}>Something went wrong</h1>
          <p style={{ fontSize: 13, color: "#d5e0d9", lineHeight: 1.6 }}>অ্যাপে একটি সমস্যা হয়েছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।</p>
          <button type="button" onClick={() => window.location.reload()} style={{ justifySelf: "center", padding: "9px 18px", borderRadius: 10, border: "none", background: "#39ff14", color: "#040906", fontWeight: 800, cursor: "pointer" }}>Reload</button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorShield>
    <App />
  </ErrorShield>
);
