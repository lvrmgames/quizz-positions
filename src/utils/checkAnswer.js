// Normalise une chaîne : minuscules, sans accents, sans espaces inutiles, sans ponctuation
function normalize(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // retire les accents
    .replace(/[^a-z0-9\s]/g, "")     // retire la ponctuation
    .replace(/\s+/g, " ")            // espaces multiples → un seul
    .trim();
}

// Distance de Levenshtein : nombre de modifications pour passer d'une chaîne à l'autre
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

// Tolérance selon la longueur : court = strict, long = plus tolérant
function tolerance(length) {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

// Vérifie si userAnswer correspond à l'une des bonnes réponses
export function checkAnswer(userAnswer, acceptedAnswers) {
  if (!userAnswer || !acceptedAnswers || acceptedAnswers.length === 0) return false;
  const user = normalize(userAnswer);
  if (!user) return false;
  for (const accepted of acceptedAnswers) {
    const target = normalize(accepted);
    if (user === target) return true;
    const dist = levenshtein(user, target);
    if (dist <= tolerance(target.length)) return true;
  }
  return false;
}