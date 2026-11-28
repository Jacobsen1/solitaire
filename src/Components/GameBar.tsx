import { useEffect, useState } from "react"
import { Button, Chip, Stack } from "@mui/material"
import type { Daily } from "../daily"
import { selectCanUndo, selectFinishedAt, selectMoves, selectStartedAt, undo } from "../Reducers/GameReducer"
import { useAppDispatch, useAppSelector } from "../store"

/** 75 → "1:15" */
export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

export const elapsedSeconds = (from: number, to: number) => Math.max(0, Math.floor((to - from) / 1000))

/** Seconds since the deal, ticking every second until the game is won. */
function useElapsedSeconds() {
  const startedAt = useAppSelector(selectStartedAt)
  const finishedAt = useAppSelector(selectFinishedAt)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (finishedAt !== null) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [startedAt, finishedAt])
  // startedAt is 0 until the first deal is dispatched (just after the first render)
  return startedAt ? elapsedSeconds(startedAt, finishedAt ?? now) : 0
}

interface Props {
  onNewGame: () => void
  daily?: Daily
}

/** New game / Undo buttons, move counter and timer above the board. */
export function GameBar({ onNewGame, daily }: Props) {
  const dispatch = useAppDispatch()
  const canUndo = useAppSelector(selectCanUndo)
  const moves = useAppSelector(selectMoves)
  const seconds = useElapsedSeconds()

  return (
    <Stack direction="row" spacing={2} className="game-bar" sx={{ alignItems: "center" }}>
      <Button variant="contained" size="small" onClick={onNewGame}>New game</Button>
      <Button variant="outlined" size="small" onClick={() => dispatch(undo())} disabled={!canUndo}>Undo</Button>
      {daily && <Chip data-testid="daily-badge" label={`Daily ${daily.date}`} color="secondary" size="small" />}
      <span className="game-bar__spacer" />
      <span>Moves: <strong data-testid="moves">{moves}</strong></span>
      <span>Time: <strong data-testid="timer">{formatTime(seconds)}</strong></span>
    </Stack>
  )
}
