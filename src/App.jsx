import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Lobby from "./pages/Lobby";
import Quiz from "./pages/Quiz";
import Results from "./pages/Results";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/room/:roomCode" element={<Lobby />} />
        <Route path="/quiz/:roomCode" element={<Quiz />} />
        <Route path="/results/:roomCode" element={<Results />} />
      </Routes>
    </BrowserRouter>
  );
}