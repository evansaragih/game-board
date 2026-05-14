import { useState, useEffect } from "react";

const P1 = "#00f0ff";
const P2 = "#ff2d78";
const FONT = "system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
const BG = "#060e06";

// ─── Landing Page ─────────────────────────────────────────────────────────────
export function LandingPage({ onStart }: { onStart: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 60); return () => clearTimeout(t); }, []);

  const tr = (d: string): React.CSSProperties => ({
    opacity: ready ? 1 : 0,
    transform: ready ? "none" : "translateY(24px)",
    transition: `opacity 0.65s ease ${d}, transform 0.65s ease ${d}`,
  });

  return (
    <div style={{
      width: "100vw", height: "100vh", background: BG,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      fontFamily: FONT, position: "relative", overflow: "hidden",
    }}>
      <style>{`
        @keyframes orbFloat { 0%,100%{transform:translate(0,0)} 50%{transform:translate(12px,-18px)} }
        @keyframes pulseBorder { 0%,100%{opacity:0.18} 50%{opacity:0.32} }
      `}</style>

      {/* Ambient glow orbs */}
      <div style={{ position:"absolute",left:"-8%",top:"10%",width:480,height:480,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(0,240,255,0.08) 0%,transparent 70%)",
        animation:"orbFloat 8s ease-in-out infinite",pointerEvents:"none" }}/>
      <div style={{ position:"absolute",right:"-8%",bottom:"10%",width:480,height:480,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(255,45,120,0.08) 0%,transparent 70%)",
        animation:"orbFloat 9s ease-in-out infinite 1.5s",pointerEvents:"none" }}/>

      {/* Court line decoration */}
      <div style={{ position:"absolute",left:"50%",top:0,bottom:0,width:1,
        background:"rgba(255,255,255,0.04)",transform:"translateX(-50%)",pointerEvents:"none",
        animation:"pulseBorder 4s ease-in-out infinite" }}/>

      {/* Subtitle */}
      <div style={{ ...tr("0s"), fontFamily:FONT, fontWeight:600, fontSize:11,
        letterSpacing:"0.45em", color:"rgba(255,255,255,0.3)",
        textTransform:"uppercase" as const, marginBottom:24 }}>
        Hand Tracking Game
      </div>

      {/* Title */}
      <div style={{ ...tr("0.1s"), textAlign:"center", marginBottom:40, lineHeight:0.88 }}>
        <div style={{ fontFamily:FONT, fontWeight:900,
          fontSize:"clamp(64px,10vw,120px)", color:"#fff", letterSpacing:"-0.03em" }}>
          AIR
        </div>
        <div style={{ fontFamily:FONT, fontWeight:900,
          fontSize:"clamp(64px,10vw,120px)", letterSpacing:"-0.03em",
          background:`linear-gradient(135deg,${P1} 0%,${P2} 100%)`,
          WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
          RACKET
        </div>
      </div>

      {/* Player preview cards */}
      <div style={{ ...tr("0.22s"),
        display:"flex", gap:0, alignItems:"stretch",
        background:"rgba(255,255,255,0.04)",
        border:"1px solid rgba(255,255,255,0.09)",
        borderRadius:20, overflow:"hidden", marginBottom:36,
        width:"min(520px,85vw)",
      }}>
        <PlayerPreview color={P1} label="PLAYER 1" side="Left Side" />
        <div style={{ width:1, background:"rgba(255,255,255,0.07)", flexShrink:0 }}/>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"center",
          padding:"0 20px", flexShrink:0 }}>
          <span style={{ fontFamily:FONT, fontWeight:900, fontSize:13,
            letterSpacing:"0.1em", color:"rgba(255,255,255,0.25)" }}>VS</span>
        </div>
        <div style={{ width:1, background:"rgba(255,255,255,0.07)", flexShrink:0 }}/>
        <PlayerPreview color={P2} label="PLAYER 2" side="Right Side" />
      </div>

      {/* Start button */}
      <div style={tr("0.34s")}>
        <button onClick={onStart} style={{
          fontFamily:FONT, fontWeight:700, fontSize:17, letterSpacing:"0.03em",
          color:"#fff",
          background:"rgba(255,255,255,0.09)",
          border:"1.5px solid rgba(255,255,255,0.2)",
          borderRadius:16, padding:"16px 56px",
          cursor:"pointer", transition:"all 0.2s ease",
        }}
          onMouseEnter={e=>{
            (e.target as HTMLButtonElement).style.background="rgba(255,255,255,0.14)";
            (e.target as HTMLButtonElement).style.borderColor="rgba(255,255,255,0.35)";
          }}
          onMouseLeave={e=>{
            (e.target as HTMLButtonElement).style.background="rgba(255,255,255,0.09)";
            (e.target as HTMLButtonElement).style.borderColor="rgba(255,255,255,0.2)";
          }}
        >
          Start Game
        </button>
      </div>

      {/* Footer note */}
      <div style={{ ...tr("0.42s"), fontFamily:FONT, fontSize:11,
        color:"rgba(255,255,255,0.22)", marginTop:20, letterSpacing:"0.15em",
        textTransform:"uppercase" as const }}>
        Camera access required · Best with good lighting
      </div>
    </div>
  );
}

function PlayerPreview({ color, label, side }: { color:string; label:string; side:string }) {
  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", padding:"22px 16px", gap:6 }}>
      <div style={{ fontFamily:FONT, fontWeight:600, fontSize:10,
        letterSpacing:"0.38em", color, marginBottom:2 }}>{label}</div>
      <div style={{ fontFamily:FONT, fontWeight:700, fontSize:15, color:"rgba(255,255,255,0.85)" }}>
        {side}
      </div>
      <div style={{ fontFamily:FONT, fontSize:11, color:"rgba(255,255,255,0.3)", marginTop:4,
        display:"flex", flexDirection:"column" as const, gap:2, textAlign:"center" as const }}>
        <span>Index finger tracking</span>
        <span>Hit the ball!</span>
      </div>
    </div>
  );
}

// ─── Name Entry Screen ────────────────────────────────────────────────────────
export function NameEntryScreen({ onStart, onBack }: {
  onStart: (names: { p1: string; p2: string }) => void;
  onBack: () => void;
}) {
  const [p1, setP1] = useState("Player 1");
  const [p2, setP2] = useState("Player 2");
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 60); return () => clearTimeout(t); }, []);

  const tr = (d: string): React.CSSProperties => ({
    opacity: ready ? 1 : 0,
    transform: ready ? "none" : "translateY(20px)",
    transition: `opacity 0.6s ease ${d}, transform 0.6s ease ${d}`,
  });

  return (
    <div style={{
      width:"100vw", height:"100vh", background:BG,
      display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center",
      fontFamily:FONT, position:"relative", overflow:"hidden", gap:0,
    }}>
      <style>{`
        .ar-input { outline:none; }
        .ar-input:focus { background:rgba(255,255,255,0.1) !important; }
      `}</style>

      {/* Ambient orbs */}
      <div style={{ position:"absolute",left:"-10%",top:"15%",width:400,height:400,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(0,240,255,0.07) 0%,transparent 70%)",pointerEvents:"none" }}/>
      <div style={{ position:"absolute",right:"-10%",bottom:"15%",width:400,height:400,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(255,45,120,0.07) 0%,transparent 70%)",pointerEvents:"none" }}/>

      {/* Header */}
      <div style={{ ...tr("0s"), textAlign:"center", marginBottom:36 }}>
        <div style={{ fontFamily:FONT, fontWeight:600, fontSize:11,
          letterSpacing:"0.45em", color:"rgba(255,255,255,0.3)",
          textTransform:"uppercase" as const, marginBottom:14 }}>
          Before the Battle
        </div>
        <div style={{ fontFamily:FONT, fontWeight:900,
          fontSize:"clamp(30px,5vw,52px)", color:"#fff", letterSpacing:"-0.02em" }}>
          Choose Your Names
        </div>
      </div>

      {/* Name inputs */}
      <div style={{ ...tr("0.15s"),
        display:"flex", gap:16, alignItems:"stretch",
        width:"min(640px,88vw)", marginBottom:32,
      }}>
        <NameCard color={P1} label="PLAYER 1" side="Left Side" value={p1} onChange={setP1} />
        <div style={{ display:"flex",alignItems:"center",justifyContent:"center",
          flexShrink:0, padding:"0 8px" }}>
          <span style={{ fontFamily:FONT, fontWeight:900, fontSize:14,
            color:"rgba(255,255,255,0.2)", letterSpacing:"0.1em" }}>VS</span>
        </div>
        <NameCard color={P2} label="PLAYER 2" side="Right Side" value={p2} onChange={setP2} />
      </div>

      {/* Buttons */}
      <div style={{ ...tr("0.28s"), display:"flex", gap:12 }}>
        <button onClick={onBack} style={{
          fontFamily:FONT, fontWeight:600, fontSize:14,
          color:"rgba(255,255,255,0.45)",
          background:"rgba(255,255,255,0.05)",
          border:"1px solid rgba(255,255,255,0.1)",
          borderRadius:12, padding:"13px 28px", cursor:"pointer",
        }}>← Back</button>
        <button onClick={() => onStart({ p1: p1.trim()||"Player 1", p2: p2.trim()||"Player 2" })}
          style={{
            fontFamily:FONT, fontWeight:700, fontSize:16,
            color:"#fff",
            background:"rgba(255,255,255,0.1)",
            border:"1.5px solid rgba(255,255,255,0.22)",
            borderRadius:12, padding:"13px 40px", cursor:"pointer",
          }}>
          Let's Play →
        </button>
      </div>
    </div>
  );
}

function NameCard({ color, label, side, value, onChange }: {
  color:string; label:string; side:string; value:string; onChange:(v:string)=>void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{
      flex:1, display:"flex", flexDirection:"column", alignItems:"center",
      background: focused ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.04)",
      border:`1.5px solid ${focused ? color+"55" : "rgba(255,255,255,0.08)"}`,
      borderRadius:16, padding:"24px 20px", gap:6,
      transition:"all 0.2s ease",
      boxShadow: focused ? `0 0 24px ${color}18` : "none",
    }}>
      <div style={{ fontFamily:FONT, fontWeight:600, fontSize:10,
        letterSpacing:"0.4em", color, marginBottom:2 }}>{label}</div>
      <div style={{ fontFamily:FONT, fontSize:11,
        color:"rgba(255,255,255,0.3)", marginBottom:16 }}>{side}</div>
      <input
        className="ar-input"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={16}
        placeholder="Enter name…"
        style={{
          width:"100%", boxSizing:"border-box" as const,
          fontFamily:FONT, fontSize:17, fontWeight:700,
          color:"#fff", textAlign:"center" as const,
          background:"rgba(255,255,255,0.06)",
          border:`1px solid ${focused ? color+"66" : "rgba(255,255,255,0.12)"}`,
          borderRadius:10, padding:"10px 12px",
          transition:"all 0.2s ease",
        }}
      />
    </div>
  );
}
