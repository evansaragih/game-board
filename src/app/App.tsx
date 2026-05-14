import { useState } from "react";
import { LandingPage, NameEntryScreen } from "./components/LandingPage";
import { BadmintonGame } from "./components/BadmintonGame";

type AppPhase = "landing" | "name_entry" | "game";

export default function App() {
  const [phase, setPhase] = useState<AppPhase>("landing");
  const [playerNames, setPlayerNames] = useState({ p1: "Player 1", p2: "Player 2" });

  return (
    <div style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
      {phase === "landing" && (
        <LandingPage onStart={() => setPhase("name_entry")} />
      )}
      {phase === "name_entry" && (
        <NameEntryScreen
          onStart={(names) => { setPlayerNames(names); setPhase("game"); }}
          onBack={() => setPhase("landing")}
        />
      )}
      {phase === "game" && (
        <BadmintonGame onBack={() => setPhase("landing")} playerNames={playerNames} />
      )}
    </div>
  );
}
