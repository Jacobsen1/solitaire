import { useCallback, useEffect } from "react"
import { Stack } from "@mui/material"
import { DndProvider } from "react-dnd"
import { HTML5Backend } from "react-dnd-html5-backend"
import type { HighscoreStore } from "@jacobsen1/game-hub-sdk"
import "./CSS/App.css"
import { GameBar } from "./Components/GameBar"
import { BOARD_WIDTH } from "./Components/layout"
import { PlayingCardPreview } from "./Components/PlayingCardPreview"
import { StartingBoard } from "./Components/StartingBoard"
import TopRow from "./Components/TopRow"
import { WinDialog } from "./Components/WinDialog"
import { firstDeal, newGame } from "./gameLogic"
import { initializeGame, selectIsWon, selectStartingDeck, selectTopRightDeck, undo } from "./Reducers/GameReducer"
import { useAppDispatch, useAppSelector } from "./store"

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select") !== null)

interface Props {
  highscore: HighscoreStore
}

function App({ highscore }: Props) {
  const dispatch = useAppDispatch()
  const startingDeck = useAppSelector(selectStartingDeck)
  const topRightDeck = useAppSelector(selectTopRightDeck)
  const isWon = useAppSelector(selectIsWon)

  useEffect(() => {
    dispatch(initializeGame(firstDeal()))
  }, [dispatch])

  // Ctrl+Z / Cmd+Z undoes the last move (not redo with Shift, and not while editing text anywhere on the page).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z" && !isEditable(e.target)) {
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
          {isWon && <WinDialog highscore={highscore} onNewGame={startNewGame} />}
        </Stack>
      </DndProvider>
    </div>
  )
}

export default App
