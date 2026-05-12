import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ref, onValue, update, remove } from "firebase/database";
import { db } from "../firebase";
import questionsData from "../data/questions.json";

export default function Lobby() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [joinPseudo, setJoinPseudo] = useState("");
  const [playerId, setPlayerId] = useState(localStorage.getItem("playerId") || "");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const roomRef = ref(db, `rooms/${roomCode}`);
    const unsub = onValue(roomRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setError("Ce salon n'existe pas ou a été supprimé.");
        setRoom(null);
      } else {
        setRoom(data);
        if (data.status === "playing") {
          navigate(`/quiz/${roomCode}`);
        } else if (data.status === "results") {
          navigate(`/results/${roomCode}`);
        }
      }
      setLoading(false);
    });
    return () => unsub();
  }, [roomCode, navigate]);

  const joinRoom = async () => {
    if (!joinPseudo.trim()) return;
    const newId = Math.random().toString(36).substring(2, 10);
    await update(ref(db, `rooms/${roomCode}/players/${newId}`), {
      name: joinPseudo.trim(),
      score: 0
    });
    localStorage.setItem("playerId", newId);
    localStorage.setItem("pseudo", joinPseudo.trim());
    setPlayerId(newId);
  };

  const updateConfig = (field, value) => {
    update(ref(db, `rooms/${roomCode}/config`), { [field]: value });
  };

  const startQuiz = async () => {
    if (!room) return;
    const map = questionsData.maps.find((m) => m.id === room.mapId);
    if (!map || !map.questions || map.questions.length === 0) {
      setError("Cette map n'a aucune question !");
      return;
    }
    const shuffled = [...map.questions].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, Math.min(room.config.numQuestions, shuffled.length));

    const playersReset = {};
    Object.entries(room.players).forEach(([id, p]) => {
      playersReset[id] = { name: p.name, score: 0 };
    });

    await update(ref(db, `rooms/${roomCode}`), {
      status: "playing",
      currentQuestion: 0,
      questionStartedAt: Date.now(),
      questions: selected,
      players: playersReset,
      answeredCount: null,
      acceleratedEndAt: null
    });
  };

  const quitLobby = async () => {
    if (!room) return;
    const confirmMsg = room.host === playerId
      ? "Tu es le host : quitter va fermer le salon pour TOUT LE MONDE. Continuer ?"
      : "Quitter le salon ?";
    if (!window.confirm(confirmMsg)) return;

    if (room.host === playerId) {
      await remove(ref(db, `rooms/${roomCode}`));
    } else {
      await remove(ref(db, `rooms/${roomCode}/players/${playerId}`));
    }
    navigate("/");
  };

  if (loading) return <div className="page"><p>Chargement...</p></div>;
  if (error) return (
    <div className="page">
      <div className="error">{error}</div>
      <button className="btn" onClick={() => navigate("/")}>Retour à l'accueil</button>
    </div>
  );
  if (!room) return <div className="page"><p>Salon introuvable.</p></div>;

  const players = room.players || {};
  const isInRoom = !!players[playerId];
  const isHost = room.host === playerId;
  const mapName = questionsData.maps.find((m) => m.id === room.mapId)?.name || "?";
  const shareLink = `${window.location.origin}/room/${roomCode}`;

  if (!isInRoom) {
    return (
      <div className="page">
        <h1>Rejoindre le salon</h1>
        <div className="card">
          <p>Salon <strong>{roomCode}</strong> — Map : <strong>{mapName}</strong></p>
          <div className="form-row" style={{ marginTop: 20 }}>
            <label>Ton pseudo</label>
            <input
              type="text"
              value={joinPseudo}
              onChange={(e) => setJoinPseudo(e.target.value)}
              placeholder="Ex: Alex"
              maxLength={20}
            />
          </div>
          <button className="btn" onClick={joinRoom} disabled={!joinPseudo.trim()}>
            Rejoindre
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h1>Lobby — {mapName}</h1>

      <div className="card">
        <h2>Lien à partager</h2>
        <div className="share-link">{shareLink}</div>
        <button
          className="btn-secondary btn"
          onClick={() => {
            navigator.clipboard.writeText(shareLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copié !" : "Copier le lien"}
        </button>
      </div>

      <div className="card">
        <h2>Joueurs ({Object.keys(players).length})</h2>
        <ul className="players-list">
          {Object.entries(players).map(([id, p]) => (
            <li key={id}>
              <span>{p.name}</span>
              {id === room.host && <span className="crown">Host</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>Configuration {!isHost && <small style={{ color: '#8a9ba8', fontSize: '0.8rem' }}>(seul le host peut modifier)</small>}</h2>
        <div className="form-row">
          <label>Nombre de questions</label>
          <input
            type="number"
            min="1"
            max="50"
            value={room.config.numQuestions}
            onChange={(e) => updateConfig("numQuestions", parseInt(e.target.value) || 1)}
            disabled={!isHost}
          />
        </div>
        <div className="form-row">
          <label>Durée par question (secondes)</label>
          <input
            type="number"
            min="5"
            max="120"
            value={room.config.timePerQuestion}
            onChange={(e) => updateConfig("timePerQuestion", parseInt(e.target.value) || 5)}
            disabled={!isHost}
          />
        </div>
      </div>

      {isHost && (
        <button
          className="btn"
          onClick={startQuiz}
          style={{ width: "100%", fontSize: "1.2rem", padding: "18px" }}
        >
          Lancer le quizz
        </button>
      )}
      {!isHost && <p style={{ textAlign: "center", color: "#8a9ba8" }}>En attente que le host lance le quizz...</p>}

      <button
        className="btn btn-secondary"
        onClick={quitLobby}
        style={{ width: "100%", marginTop: 20 }}
      >
        Quitter le salon
      </button>
    </div>
  );
}