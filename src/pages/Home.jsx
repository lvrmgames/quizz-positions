import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ref, set } from "firebase/database";
import { db } from "../firebase";
import questionsData from "../data/questions.json";

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export default function Home() {
  const [pseudo, setPseudo] = useState("");
  const [selectedMap, setSelectedMap] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const createRoom = async () => {
    if (!pseudo.trim()) {
      setError("Entre ton pseudo d'abord !");
      return;
    }
    if (!selectedMap) {
      setError("Choisis une map !");
      return;
    }
    const roomCode = generateRoomCode();
    const playerId = Math.random().toString(36).substring(2, 10);

    try {
      await set(ref(db, `rooms/${roomCode}`), {
        host: playerId,
        mapId: selectedMap,
        status: "lobby",
        createdAt: Date.now(),
        players: {
          [playerId]: { name: pseudo.trim(), score: 0 }
        },
        config: { numQuestions: 10, timePerQuestion: 15 }
      });
      localStorage.setItem("playerId", playerId);
      localStorage.setItem("pseudo", pseudo.trim());
      navigate(`/room/${roomCode}`);
    } catch (e) {
      setError("Erreur de connexion à Firebase : " + e.message);
    }
  };

  return (
    <div className="page">
      <h1>🎯 Quizz Positions</h1>
      <p className="subtitle">Teste tes connaissances sur les positions des maps</p>

      <div className="card">
        <div className="form-row">
          <label>Ton pseudo</label>
          <input
            type="text"
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            placeholder="Ex: Alex"
            maxLength={20}
          />
        </div>

        <h2>Choisis la map</h2>
        <div className="maps-grid">
          {questionsData.maps.map((m) => (
            <div
              key={m.id}
              className="map-card"
              onClick={() => setSelectedMap(m.id)}
              style={{
                borderColor: selectedMap === m.id ? "#4fc3f7" : "#2a3a4f",
                background: selectedMap === m.id ? "#243447" : "#1a2332"
              }}
            >
              {m.name}
            </div>
          ))}
        </div>

        {error && <div className="error">{error}</div>}

        <div className="actions" style={{ marginTop: 30 }}>
          <button className="btn" onClick={createRoom}>
            Créer un salon
          </button>
        </div>
      </div>
    </div>
  );
}