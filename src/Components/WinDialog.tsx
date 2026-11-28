import { useEffect, useState } from "react"
import { Button, Paper, Stack, TextField } from "@mui/material"
import type { HighscoreStore, Score } from "@jacobsen1/game-hub-sdk"
import { selectFinishedAt, selectMoves, selectStartedAt } from "../Reducers/GameReducer"
import { useAppSelector } from "../store"
import { elapsedSeconds, formatTime } from "./GameBar"

const GAME = "solitaire"
const NAME_KEY = "solitaire:last-name"

function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? ""
  } catch {
    return ""
  }
}

function storeName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name)
  } catch {
    // storage unavailable: the name just isn't remembered
  }
}

/** The ten fastest scores of one variant: the daily's, or (undefined) the normal games'. */
async function topTen(highscore: HighscoreStore, variant: string | undefined): Promise<Score[]> {
  const scores = (await highscore.list(GAME)).filter((score) => score.variant === variant)
  return scores.sort((a, b) => a.value - b.value).slice(0, 10)
}

interface Props {
  highscore: HighscoreStore
  onNewGame: () => void
  /** Set in the daily challenge: the score is saved and listed with it. */
  variant?: string
}

/** Shown over the board once all four foundations are complete. */
export function WinDialog({ highscore, onNewGame, variant }: Props) {
  const moves = useAppSelector(selectMoves)
  const seconds = elapsedSeconds(useAppSelector(selectStartedAt), useAppSelector(selectFinishedAt) ?? 0)
  const [name, setName] = useState(loadName)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(false)
  const [scores, setScores] = useState<Score[]>([])

  useEffect(() => {
    let active = true
    topTen(highscore, variant).then((top) => active && setScores(top), () => {})
    return () => {
      active = false
    }
  }, [highscore, variant])

  const save = async () => {
    const trimmed = name.trim()
    setSaved(true)
    setError(false)
    storeName(trimmed)
    try {
      await highscore.add(GAME, { name: trimmed, value: seconds, date: new Date().toISOString(), ...(variant && { variant }) })
    } catch {
      setSaved(false)
      setError(true)
      return
    }
    setScores(await topTen(highscore, variant).catch(() => scores))
  }

  return (
    <div className="win-overlay">
      <Paper role="dialog" aria-modal="true" aria-labelledby="solitaire-win-title" className="win-dialog" elevation={8}>
        <h2 id="solitaire-win-title">You won!</h2>
        <p>
          Time <strong data-testid="win-time">{formatTime(seconds)}</strong> · Moves <strong data-testid="win-moves">{moves}</strong>
        </p>
        <Stack
          component="form"
          direction="row"
          spacing={1}
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <TextField label="Name" size="small" value={name} onChange={(e) => setName(e.target.value)} disabled={saved} />
          <Button type="submit" variant="contained" disabled={saved || name.trim() === ""}>Save score</Button>
        </Stack>
        {error && <p role="alert" className="win-dialog__error">Your score could not be saved. Try again.</p>}
        <h3>Top 10</h3>
        {scores.length === 0 ? (
          <p>No scores yet.</p>
        ) : (
          <ol data-testid="highscores">
            {scores.map((score, idx) => (
              <li key={idx}>
                {score.name} – {formatTime(score.value)}
              </li>
            ))}
          </ol>
        )}
        <Button variant="outlined" onClick={onNewGame}>New game</Button>
      </Paper>
    </div>
  )
}
