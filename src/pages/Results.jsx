import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ref, onValue, update, remove } from "firebase/database";
import { db } from "../firebase";
import questionsData from "../data/questions.json";

export default function Results() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const playerId = localStorage.getItem("playerId");

  useEffect(() => {
    const unsub = onValue(ref(db, `rooms/${roomCode}`), (snap) => {
      const data = snap.val();
      if (!data) {
        navigate("/");
        return;
      }
      setRoom(data);
      if (data.status === "lobby") {
        navigate(`/room/${roomCode}`);
      } else if (data.status === "playing") {
        navigate(`/quiz/${roomCode}`);
      }
    });
    return () => unsub();
  }, [roomCode, navigate]);

  const playAgainSameMap = async () => {
    const playersReset = {};
    Object.entries(room.players).forEach(([id, p]) => {
      playersReset[id] = { name: p.name, score: 0 };
    });
    await update(ref(db, `rooms/${roomCode}`), {
      status: "lobby",
      players: playersReset,
      questions: null,
      currentQuestion: null,
      questionStartedAt: null,
      answeredCount: null,
      acceleratedEndAt: null,
      history: null
    });
  };

  const changeMap = async (newMapId) => {
    const playersReset = {};
    Object.entries(room.players).forEach(([id, p]) => {
      playersReset[id] = { name: p.name, score: 0 };
    });
    await update(ref(db, `rooms/${roomCode}`), {
      mapId: newMapId,
      status: "lobby",
      players: playersReset,
      questions: null,
      currentQuestion: null,
      questionStartedAt: null,
      answeredCount: null,
      acceleratedEndAt: null,
      history: null
    });
  };

  const backToHome = async () => {
    if (!room) {
      navigate("/");
      return;
    }
    const confirmMsg = room.host === playerId
      ? "Tu es le host : retourner à l'accueil va fermer la partie pour TOUT LE MONDE. Continuer ?"
      : "Retourner à l'accueil ?";
    if (!window.confirm(confirmMsg)) return;

    if (room.host === playerId) {
      await remove(ref(db, `rooms/${roomCode}`));
    } else {
      await remove(ref(db, `rooms/${roomCode}/players/${playerId}`));
    }
    navigate("/");
  };

  if (!room) return <div className="page"><p>Chargement...</p></div>;

  const isHost = room.host === playerId;
  const players = room.players || {};
  const sorted = Object.entries(players).sort(([, a], [, b]) => b.score - a.score);
  const mapName = questionsData.maps.find((m) => m.id === room.mapId)?.name || "?";
  const questions = room.questions || [];
  const history = room.history || {};

  return (
    <div className="page">
      <h1>Classement final</h1>
      <p className="subtitle">Map : {mapName}</p>

      <div className="scoreboard">
        {sorted.map(([id, p], i) => (
          <div key={id} className={`score-row ${i === 0 ? "first" : ""}`}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <span className="rank">#{i + 1}</span>
              <span>
                {p.name} {id === playerId && "(toi)"}
              </span>
            </div>
            <strong>{p.score} pts</strong>
          </div>
        ))}
      </div>

      {/* === RÉSUMÉ DES QUESTIONS === */}
      {questions.length > 0 && (
        <div className="card" style={{ marginTop: 30 }}>
          <h2>Résumé des questions</h2>
          {questions.map((q, qIndex) => {
            const questionAnswers = history[qIndex] || {};
            return (
              <div key={qIndex} className="question-recap">
                <p className="question-recap-title">
                  <strong>Question {qIndex + 1}</strong> : Bonne réponse → <span className="correct-answer">{q.answers[0]}</span>
                  {q.answers.length > 1 && (
                    <small style={{ color: "#8a9ba8" }}> (ou : {q.answers.slice(1).join(", ")})</small>
                  )}
                </p>
                <ul className="question-recap-answers">
                  {Object.entries(players).map(([id, p]) => {
                    const playerAnswer = questionAnswers[id];
                    const text = playerAnswer?.text;
                    const correct = playerAnswer?.correct;
                    return (
                      <li key={id}>
                        <span>{p.name}{id === playerId && " (toi)"}</span>
                        <span>
                          {text ? `"${text}"` : <em style={{ color: "#8a9ba8" }}>(pas de réponse)</em>}
                          {" "}
                          {correct ? "✓" : "✗"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {isHost ? (
        <>
          <div className="actions" style={{ marginTop: 30 }}>
            <button className="btn" onClick={playAgainSameMap}>
              Rejouer ({mapName})
            </button>
          </div>

          <div className="card" style={{ marginTop: 20 }}>
            <h2>Changer de map</h2>
            <div className="maps-grid">
              {questionsData.maps
                .filter((m) => m.id !== room.mapId)
                .map((m) => (
                  <div
                    key={m.id}
                    className="map-card"
                    onClick={() => changeMap(m.id)}
                  >
                    {m.name}
                  </div>
                ))}
            </div>
          </div>
        </>
      ) : (
        <p style={{ textAlign: "center", color: "#8a9ba8", marginTop: 30 }}>
          En attente que le host relance ou change de map...
        </p>
      )}

      <button
        className="btn btn-secondary"
        onClick={backToHome}
        style={{ width: "100%", marginTop: 20 }}
      >
        Retour à l'accueil
      </button>
    </div>
  );
}