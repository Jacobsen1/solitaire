import { useCallback, useEffect } from "react"
import { Stack } from "@mui/material"
import { DndProvider } from "react-dnd"
import { HTML5Backend } from "react-dnd-html5-backend"
import type { HighscoreStore } from "@jacobsen1/game-hub-sdk"
import "./CSS/App.css"
import { elapsedSeconds, GameBar } from "./Components/GameBar"
import { BOARD_WIDTH } from "./Components/layout"
import { PlayingCardPreview } from "./Components/PlayingCardPreview"
import { StartingBoard } from "./Components/StartingBoard"
import TopRow from "./Components/TopRow"
import { WinDialog } from "./Components/WinDialog"
import { firstDeal, newGame } from "./gameLogic"
import {
  initializeGame, selectFinishedAt, selectMoves, selectStartedAt, selectStartingDeck, selectTopRightDeck, undo,
} from "./Reducers/GameReducer"
import { useAppDispatch, useAppSelector } from "./store"

interface Props {
  highscore: HighscoreStore
}

function App({ highscore }: Props) {
  const dispatch = useAppDispatch()
  const startingDeck = useAppSelector(selectStartingDeck)
  const topRightDeck = useAppSelector(selectTopRightDeck)
  const moves = useAppSelector(selectMoves)
  const startedAt = useAppSelector(selectStartedAt)
  const finishedAt = useAppSelector(selectFinishedAt)

  useEffect(() => {
    dispatch(initializeGame(firstDeal()))
  }, [dispatch])

  // Ctrl+Z / Cmd+Z undoes the last move (but not while typing in a text field).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        dispatch(undo())
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [dispatch])

  const startNewGame = useCallback(() => dispatch(initializeGame(newGame())), [dispatch])

  return (
    <div className="App">
      <DndProvider backend={HTML5Backend}>
        <PlayingCardPreview />
        <Stack spacing={3} className="board" sx={{ width: BOARD_WIDTH, flexShrink: 0, margin: "20px auto", padding: 4 }}>
          <GameBar onNewGame={startNewGame} />
          <Stack spacing={8}>
            <TopRow topRightDeck={topRightDeck} />
            <StartingBoard startingDeck={startingDeck} />
          </Stack>
          {finishedAt !== null && (
            <WinDialog
              seconds={elapsedSeconds(startedAt, finishedAt)}
              moves={moves}
              highscore={highscore}
              onNewGame={startNewGame}
            />
          )}
        </Stack>
      </DndProvider>
    </div>
  )
}

export default App
