import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ref, onValue, update, remove } from "firebase/database";
import { db } from "../firebase";
import { checkAnswer } from "../utils/checkAnswer";

export default function Quiz() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const playerId = localStorage.getItem("playerId");
  const timerRef = useRef(null);
  const [fadeKey, setFadeKey] = useState(0);
  const timeUpRecordedRef = useRef(null);

  useEffect(() => {
    const unsub = onValue(ref(db, `rooms/${roomCode}`), (snap) => {
      const data = snap.val();
      if (!data) {
        navigate("/");
        return;
      }
      setRoom(data);
      if (data.status === "results") {
        navigate(`/results/${roomCode}`);
      } else if (data.status === "lobby") {
        navigate(`/room/${roomCode}`);
      }
    });
    return () => unsub();
  }, [roomCode, navigate]);

  // Reset à chaque nouvelle question + animation
  useEffect(() => {
    if (!room) return;
    setAnswer("");
    setSubmitted(false);
    setIsCorrect(false);
    setFadeKey((k) => k + 1);
    timeUpRecordedRef.current = null;
  }, [room?.currentQuestion]);

  // Timer
  useEffect(() => {
    if (!room || room.status !== "playing") return;
    const tick = () => {
      const elapsed = (Date.now() - room.questionStartedAt) / 1000;
      const totalTime = room.acceleratedEndAt
        ? (room.acceleratedEndAt - room.questionStartedAt) / 1000
        : room.config.timePerQuestion;
      const remaining = Math.max(0, totalTime - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0 && !submitted) {
        setSubmitted(true);
        setIsCorrect(false);
        // Enregistrer "pas de réponse" si on n'a rien tapé
        if (timeUpRecordedRef.current !== room.currentQuestion) {
          timeUpRecordedRef.current = room.currentQuestion;
          recordNoAnswer();
        }
      }
    };
    tick();
    timerRef.current = setInterval(tick, 100);
    return () => clearInterval(timerRef.current);
  }, [room?.currentQuestion, room?.questionStartedAt, room?.acceleratedEndAt, submitted]);

  // Host : avance auto à la question suivante
  useEffect(() => {
    if (!room || room.status !== "playing") return;
    if (room.host !== playerId) return;
    const elapsed = (Date.now() - room.questionStartedAt) / 1000;
    const baseTime = room.acceleratedEndAt
      ? (room.acceleratedEndAt - room.questionStartedAt) / 1000
      : room.config.timePerQuestion;
    const totalTime = baseTime + 3;
    const remaining = (totalTime - elapsed) * 1000;
    if (remaining <= 0) {
      advanceQuestion();
      return;
    }
    const timeout = setTimeout(() => advanceQuestion(), remaining);
    return () => clearTimeout(timeout);
  }, [room?.currentQuestion, room?.questionStartedAt, room?.acceleratedEndAt, room?.status]);

  // Host : détecte si tout le monde a répondu => accélère
  useEffect(() => {
    if (!room || room.status !== "playing") return;
    if (room.host !== playerId) return;
    if (room.acceleratedEndAt) return;

    const players = room.players || {};
    const answeredPlayers = room.answeredCount?.[room.currentQuestion] || {};
    const totalPlayers = Object.keys(players).length;
    const answered = Object.keys(answeredPlayers).length;

    if (answered >= totalPlayers && totalPlayers > 0) {
      const newEnd = Date.now() + 2000;
      update(ref(db, `rooms/${roomCode}`), { acceleratedEndAt: newEnd });
    }
  }, [room?.answeredCount, room?.currentQuestion, room?.players]);

  const advanceQuestion = async () => {
    if (!room) return;
    const next = room.currentQuestion + 1;
    if (next >= room.questions.length) {
      await update(ref(db, `rooms/${roomCode}`), { status: "results", acceleratedEndAt: null });
    } else {
      await update(ref(db, `rooms/${roomCode}`), {
        currentQuestion: next,
        questionStartedAt: Date.now(),
        acceleratedEndAt: null
      });
    }
  };

  // Enregistre "pas de réponse" si le joueur n'a rien tapé avant la fin
  const recordNoAnswer = async () => {
    if (!room) return;
    await update(ref(db, `rooms/${roomCode}/history/${room.currentQuestion}/${playerId}`), {
      text: "",
      correct: false
    });
    await update(ref(db, `rooms/${roomCode}/answeredCount/${room.currentQuestion}`), {
      [playerId]: true
    });
  };

  const submitAnswer = async () => {
    if (submitted || !room) return;
    const question = room.questions[room.currentQuestion];
    const correct = checkAnswer(answer, question.answers);
    setIsCorrect(correct);
    setSubmitted(true);

    // Enregistre la réponse dans l'historique
    await update(ref(db, `rooms/${roomCode}/history/${room.currentQuestion}/${playerId}`), {
      text: answer.trim(),
      correct: correct
    });

    // Marque comme ayant répondu
    await update(ref(db, `rooms/${roomCode}/answeredCount/${room.currentQuestion}`), {
      [playerId]: true
    });

    if (correct) {
      const currentScore = room.players[playerId]?.score || 0;
      await update(ref(db, `rooms/${roomCode}/players/${playerId}`), {
        score: currentScore + 1
      });
    }
  };

  const quitGame = async () => {
    if (!room) return;
    const confirmMsg = room.host === playerId
      ? "Tu es le host : quitter va fermer la partie pour TOUT LE MONDE. Continuer ?"
      : "Quitter la partie ?";
    if (!window.confirm(confirmMsg)) return;

    if (room.host === playerId) {
      await remove(ref(db, `rooms/${roomCode}`));
    } else {
      await remove(ref(db, `rooms/${roomCode}/players/${playerId}`));
    }
    navigate("/");
  };

  if (!room || room.status !== "playing") {
    return <div className="page"><p>Chargement du quizz...</p></div>;
  }

  const question = room.questions[room.currentQuestion];
  if (!question) return <div className="page"><p>Question introuvable...</p></div>;

  const isTimeUp = timeLeft <= 0;
  const showFeedback = submitted || isTimeUp;

  return (
    <div className="page">
      <h2 style={{ textAlign: "center" }}>
        Question {room.currentQuestion + 1} / {room.questions.length}
      </h2>

      <div className={`timer ${timeLeft < 5 ? "warning" : ""}`}>
        {Math.ceil(timeLeft)}s
      </div>

      <div className="card fade-in" key={fadeKey}>
        <p style={{ textAlign: "center", fontSize: "1.2rem", marginBottom: 10 }}>
          Quel est le nom de cette position ?
        </p>
        <img
          src={question.image}
          alt="Position"
          className="quiz-image"
          onError={(e) => { e.target.style.display = "none"; }}
        />

        {!showFeedback && (
          <>
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
              placeholder="Tape ta reponse..."
              autoFocus
            />
            <button
              className="btn"
              onClick={submitAnswer}
              disabled={!answer.trim()}
              style={{ marginTop: 12, width: "100%" }}
            >
              Valider
            </button>
          </>
        )}

        {submitted && !isTimeUp && (
          <p style={{ textAlign: "center", color: "#8a9ba8", marginTop: 12 }}>
            Reponse enregistree. En attente des autres joueurs...
          </p>
        )}

        {showFeedback && (
          <div className={`feedback ${isCorrect ? "correct" : "wrong"}`}>
            {isCorrect ? (
              <>Bonne reponse !</>
            ) : (
              <>
                Mauvaise reponse !<br />
                <small>Reponse(s) acceptee(s) : {question.answers.join(", ")}</small>
              </>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Scores en direct</h2>
        <ul className="players-list">
          {Object.entries(room.players || {})
            .sort(([, a], [, b]) => b.score - a.score)
            .map(([id, p]) => (
              <li key={id}>
                <span>{p.name} {id === playerId && "(toi)"}</span>
                <strong>{p.score} pts</strong>
              </li>
            ))}
        </ul>
      </div>

      <button
        className="btn btn-secondary"
        onClick={quitGame}
        style={{ width: "100%", marginTop: 20 }}
      >
        Quitter la partie
      </button>
    </div>
  );
}