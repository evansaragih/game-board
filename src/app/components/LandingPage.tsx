import { useState, useEffect } from "react";

// ─── Shared styles ────────────────────────────────────────────────────────────
const FUN = {
  p1: "#00f0ff",
  p2: "#ff2d78",
  accent: "#ffe600",
  bg: "linear-gradient(135deg, #0d0b1e 0%, #1a0533 50%, #0d1b2a 100%)",
  card: "rgba(255,255,255,0.04)",
  border: "rgba(255,255,255,0.1)",
};

const funBtn: React.CSSProperties = {
  fontFamily: "'Special Elite','Courier New',monospace",
  fontSize: 16,
  letterSpacing: "0.25em",
  textTransform: "uppercase",
  border: "none",
  borderRadius: 8,
  padding: "14px 40px",
  cursor: "pointer",
  fontWeight: 700,
  transition: "all 0.2s ease",
};

// ─── Landing Page ─────────────────────────────────────────────────────────────
interface LandingPageProps {
  onStart: () => void;
}

export function LandingPage({ onStart }: LandingPageProps) {
  const [hovered, setHovered] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60);
    return () => clearInterval(id);
  }, []);

  const pulse = 0.85 + 0.15 * Math.sin((tick / 20) * Math.PI);

  return (
    <div style={{
      width: "100vw", height: "100vh",
      background: FUN.bg,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      fontFamily: "'Playfair Display', Georgia, serif",
      position: "relative", overflow: "hidden",
    }}>
      <style>{`
        @keyframes float { 0%,100%{transform:translateY(0) rotate(-20deg)} 50%{transform:translateY(-18px) rotate(-20deg)} }
        @keyframes floatR { 0%,100%{transform:translateY(0) rotate(20deg) scaleX(-1)} 50%{transform:translateY(-14px) rotate(20deg) scaleX(-1)} }
        @keyframes starPulse { 0%,100%{opacity:0.15;transform:scale(1)} 50%{opacity:0.4;transform:scale(1.3)} }
        @keyframes titleGlow { 0%,100%{text-shadow:0 0 30px rgba(0,240,255,0.6),0 0 60px rgba(0,240,255,0.3)} 50%{text-shadow:0 0 50px rgba(0,240,255,0.9),0 0 100px rgba(0,240,255,0.5)} }
        @keyframes badgeIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      {/* Stars */}
      {[...Array(24)].map((_, i) => (
        <div key={i} style={{
          position: "absolute",
          left: `${(i * 37 + 11) % 100}%`,
          top: `${(i * 53 + 7) % 100}%`,
          width: i % 3 === 0 ? 4 : 2,
          height: i % 3 === 0 ? 4 : 2,
          borderRadius: "50%",
          background: i % 4 === 0 ? FUN.p1 : i % 4 === 1 ? FUN.p2 : i % 4 === 2 ? FUN.accent : "#fff",
          animation: `starPulse ${2 + (i % 4) * 0.7}s ease-in-out infinite`,
          animationDelay: `${(i * 0.3) % 2.5}s`,
        }} />
      ))}

      {/* Glow orbs */}
      <div style={{
        position: "absolute", left: "10%", top: "20%",
        width: 350, height: 350, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(0,240,255,0.12) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", right: "10%", bottom: "20%",
        width: 350, height: 350, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,45,120,0.12) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* Floating shuttlecocks */}
      <div style={{ position: "absolute", left: "6%", top: "50%", fontSize: 100, userSelect: "none", opacity: 0.2, animation: "float 4s ease-in-out infinite" }}>🏸</div>
      <div style={{ position: "absolute", right: "6%", top: "50%", fontSize: 100, userSelect: "none", opacity: 0.2, animation: "floatR 3.5s ease-in-out infinite 0.5s" }}>🏸</div>

      {/* Title */}
      <p style={{
        fontFamily: "'Special Elite','Courier New',monospace",
        color: "rgba(255,255,255,0.4)", letterSpacing: "0.5em",
        fontSize: 11, textTransform: "uppercase", margin: "0 0 20px",
        animation: "badgeIn 0.6s ease both",
      }}>✦ Hand Tracking Game ✦</p>

      <h1 style={{
        fontSize: "clamp(56px,9vw,110px)", fontWeight: 900,
        color: "#fff", margin: "0 0 0", lineHeight: 1.0,
        textAlign: "center", letterSpacing: "-0.02em",
        animation: "badgeIn 0.6s ease 0.1s both",
      }}>
        Hand
      </h1>
      <h1 style={{
        fontSize: "clamp(56px,9vw,110px)", fontWeight: 900, fontStyle: "italic",
        color: FUN.p1, margin: "0 0 12px", lineHeight: 1.0,
        textAlign: "center", letterSpacing: "-0.02em",
        animation: "titleGlow 2.5s ease-in-out infinite, badgeIn 0.6s ease 0.2s both",
      }}>
        Badminton
      </h1>

      {/* Divider */}
      <div style={{
        width: "min(500px,70vw)", height: 1, margin: "20px 0 28px",
        background: "linear-gradient(90deg,transparent,rgba(0,240,255,0.5),rgba(255,45,120,0.5),transparent)",
        animation: "badgeIn 0.6s ease 0.3s both",
      }} />

      {/* Player cards */}
      <div style={{
        display: "grid", gridTemplateColumns: "1fr auto 1fr",
        gap: 24, width: "min(700px,85vw)", marginBottom: 44,
        animation: "badgeIn 0.6s ease 0.4s both",
      }}>
        <FunPlayerCard player="Player 1" color={FUN.p1} side="Left Side" emoji="🤚" />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, paddingTop: 8 }}>
          <span style={{ fontSize: 22, opacity: 0.6 }}>⚡</span>
          <div style={{ width: 1, height: 60, background: "linear-gradient(180deg,transparent,rgba(255,255,255,0.2),transparent)" }} />
          <span style={{ fontFamily: "'Special Elite',monospace", color: FUN.accent, fontSize: 18, fontWeight: 700, textShadow: `0 0 20px ${FUN.accent}` }}>VS</span>
          <div style={{ width: 1, height: 60, background: "linear-gradient(180deg,rgba(255,255,255,0.2),transparent)" }} />
        </div>
        <FunPlayerCard player="Player 2" color={FUN.p2} side="Right Side" emoji="🖐" />
      </div>

      {/* Start button */}
      <button
        onClick={onStart}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          ...funBtn,
          fontSize: "clamp(15px,2vw,19px)",
          background: hovered
            ? `linear-gradient(135deg,${FUN.p1},#0099cc)`
            : "rgba(0,240,255,0.1)",
          color: FUN.p1,
          border: `2px solid ${FUN.p1}`,
          boxShadow: hovered
            ? `0 0 40px rgba(0,240,255,0.5), 0 0 80px rgba(0,240,255,0.2)`
            : `0 0 20px rgba(0,240,255,0.2)`,
          transform: hovered ? "translateY(-3px) scale(1.04)" : "scale(1)",
          animation: "badgeIn 0.6s ease 0.5s both",
        }}
      >
        ✦ Start Game ✦
      </button>

      <p style={{
        fontFamily: "'Special Elite',monospace", color: "rgba(255,255,255,0.3)",
        fontSize: 11, marginTop: 20, letterSpacing: "0.15em", textAlign: "center",
      }}>
        Camera access required · Best with good lighting
      </p>
    </div>
  );
}

// ─── Name Entry Screen ────────────────────────────────────────────────────────
interface NameEntryProps {
  onStart: (names: { p1: string; p2: string }) => void;
  onBack: () => void;
}

export function NameEntryScreen({ onStart, onBack }: NameEntryProps) {
  const [p1, setP1] = useState("Player 1");
  const [p2, setP2] = useState("Player 2");
  const [hovered, setHovered] = useState(false);

  const handleStart = () => {
    onStart({
      p1: p1.trim() || "Player 1",
      p2: p2.trim() || "Player 2",
    });
  };

  return (
    <div style={{
      width: "100vw", height: "100vh", background: FUN.bg,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      fontFamily: "'Playfair Display',Georgia,serif",
      position: "relative", overflow: "hidden",
      gap: 0,
    }}>
      <style>{`
        @keyframes nameIn { from{opacity:0;transform:translateY(30px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glowCyan { 0%,100%{box-shadow:0 0 16px rgba(0,240,255,0.3)} 50%{box-shadow:0 0 32px rgba(0,240,255,0.6)} }
        @keyframes glowPink { 0%,100%{box-shadow:0 0 16px rgba(255,45,120,0.3)} 50%{box-shadow:0 0 32px rgba(255,45,120,0.6)} }
        .name-input { outline:none; background:rgba(255,255,255,0.05) !important; }
        .name-input:focus { background:rgba(255,255,255,0.09) !important; }
      `}</style>

      {/* Glow orbs */}
      <div style={{ position:"absolute",left:"5%",top:"15%",width:300,height:300,borderRadius:"50%",background:"radial-gradient(circle,rgba(0,240,255,0.1) 0%,transparent 70%)",pointerEvents:"none" }} />
      <div style={{ position:"absolute",right:"5%",bottom:"15%",width:300,height:300,borderRadius:"50%",background:"radial-gradient(circle,rgba(255,45,120,0.1) 0%,transparent 70%)",pointerEvents:"none" }} />

      {/* Header */}
      <div style={{ textAlign:"center", marginBottom:36, animation:"nameIn 0.5s ease both" }}>
        <p style={{ fontFamily:"'Special Elite',monospace", color:"rgba(255,255,255,0.4)", letterSpacing:"0.5em", fontSize:11, textTransform:"uppercase", margin:"0 0 12px" }}>
          ✦ Before the Battle ✦
        </p>
        <h2 style={{ fontSize:"clamp(32px,5vw,56px)", fontWeight:900, color:"#fff", margin:0, lineHeight:1.1 }}>
          Enter Player Names
        </h2>
      </div>

      {/* Name inputs side by side */}
      <div style={{
        display:"flex", gap:32, alignItems:"stretch",
        width:"min(720px,88vw)", marginBottom:40,
        animation:"nameIn 0.5s ease 0.15s both",
      }}>
        <NameCard
          color={FUN.p1}
          emoji="🤚"
          label="PLAYER 1"
          side="Left Side"
          value={p1}
          onChange={setP1}
          glowAnim="glowCyan"
        />
        <div style={{ display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,flexShrink:0 }}>
          <span style={{ fontFamily:"'Special Elite',monospace",color:FUN.accent,fontSize:24,fontWeight:700,textShadow:`0 0 20px ${FUN.accent}` }}>VS</span>
        </div>
        <NameCard
          color={FUN.p2}
          emoji="🖐"
          label="PLAYER 2"
          side="Right Side"
          value={p2}
          onChange={setP2}
          glowAnim="glowPink"
        />
      </div>

      {/* Buttons */}
      <div style={{ display:"flex", gap:16, animation:"nameIn 0.5s ease 0.3s both" }}>
        <button
          onClick={onBack}
          style={{
            ...funBtn,
            fontSize:13,
            background:"rgba(255,255,255,0.05)",
            color:"rgba(255,255,255,0.5)",
            border:"2px solid rgba(255,255,255,0.15)",
            padding:"12px 28px",
          }}
        >
          ← Back
        </button>
        <button
          onClick={handleStart}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{
            ...funBtn,
            fontSize:"clamp(14px,1.8vw,17px)",
            background: hovered
              ? `linear-gradient(135deg,#ff2d78,#cc0055)`
              : "rgba(255,45,120,0.1)",
            color: FUN.p2,
            border: `2px solid ${FUN.p2}`,
            boxShadow: hovered
              ? `0 0 40px rgba(255,45,120,0.5), 0 0 80px rgba(255,45,120,0.2)`
              : `0 0 20px rgba(255,45,120,0.2)`,
            transform: hovered ? "translateY(-3px) scale(1.04)" : "scale(1)",
          }}
        >
          ⚡ Let's Play! ⚡
        </button>
      </div>
    </div>
  );
}

function NameCard({ color, emoji, label, side, value, onChange, glowAnim }: {
  color: string; emoji: string; label: string; side: string;
  value: string; onChange: (v: string) => void; glowAnim: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{
      flex: 1, display:"flex",flexDirection:"column",alignItems:"center",
      background: FUN.card,
      border: `2px solid ${focused ? color : "rgba(255,255,255,0.1)"}`,
      borderRadius: 16, padding:"28px 24px",
      boxShadow: focused ? `0 0 32px ${color}44` : "none",
      transition:"all 0.2s ease",
    }}>
      <div style={{ fontSize:40, marginBottom:12 }}>{emoji}</div>
      <div style={{ fontFamily:"'Special Elite',monospace", color, fontSize:11, letterSpacing:"0.4em", marginBottom:4, textShadow:`0 0 12px ${color}` }}>
        {label}
      </div>
      <div style={{ fontFamily:"'Special Elite',monospace", color:"rgba(255,255,255,0.3)", fontSize:10, letterSpacing:"0.2em", marginBottom:20 }}>
        {side}
      </div>
      <input
        className="name-input"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={16}
        placeholder="Enter name..."
        style={{
          width:"100%", boxSizing:"border-box",
          fontFamily:"'Playfair Display',Georgia,serif",
          fontSize:18, fontWeight:700,
          color:"#fff", textAlign:"center",
          background:"rgba(255,255,255,0.05)",
          border:`1px solid ${focused ? color : "rgba(255,255,255,0.15)"}`,
          borderRadius:8, padding:"10px 14px",
          transition:"all 0.2s ease",
        }}
      />
    </div>
  );
}

// ─── Shared sub-components ────────────────────────────────────────────────────
function FunPlayerCard({ player, color, side, emoji }: { player:string; color:string; side:string; emoji:string }) {
  return (
    <div style={{
      background: FUN.card,
      border: `1px solid ${color}44`,
      borderRadius:12, padding:"20px 16px",
      textAlign:"center",
      boxShadow: `0 0 20px ${color}22`,
    }}>
      <div style={{ fontSize:36, marginBottom:8 }}>{emoji}</div>
      <div style={{ fontSize:"clamp(15px,1.8vw,18px)", fontWeight:700, color, marginBottom:4, textShadow:`0 0 16px ${color}` }}>
        {player}
      </div>
      <div style={{ fontFamily:"'Special Elite',monospace", fontSize:10, color:"rgba(255,255,255,0.35)", letterSpacing:"0.2em", marginBottom:14 }}>
        {side}
      </div>
      <div style={{ width:30, height:1, background:color, margin:"0 auto 14px", opacity:0.5 }} />
      {["Use your index finger","Keep hand in frame","Hit the ball!"].map((inst,i) => (
        <p key={i} style={{ fontFamily:"'Special Elite',monospace", fontSize:"clamp(9px,1.1vw,11px)", color:"rgba(255,255,255,0.45)", margin:"4px 0" }}>
          {inst}
        </p>
      ))}
    </div>
  );
}
