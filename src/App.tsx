import { useCallback, useEffect, useRef, useState } from "react"
import { Stack } from "@mui/material"
import { DndProvider } from "react-dnd-multi-backend"
import { HTML5toTouch } from "rdndmb-html5-to-touch"
import type { HighscoreStore } from "@jacobsen1/game-hub-sdk"
import "./CSS/App.css"
import { GameBar } from "./Components/GameBar"
import { BOARD_OUTER_WIDTH, BOARD_PADDING, BOARD_WIDTH } from "./Components/layout"
import { PlayingCardPreview } from "./Components/PlayingCardPreview"
import { StartingBoard } from "./Components/StartingBoard"
import TopRow from "./Components/TopRow"
import { WinDialog } from "./Components/WinDialog"
import { firstDeal, newGame } from "./gameLogic"
import { dailyVariant, mulberry32, type Daily } from "./daily"
import { initializeGame, selectIsWon, selectStartingDeck, selectTopRightDeck, undo } from "./Reducers/GameReducer"
import { useAppDispatch, useAppSelector } from "./store"

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select") !== null)

/** Scale (at most 1) that fits the fixed-width board into the width of `ref`'s element. */
function useFitScale(ref: React.RefObject<HTMLElement | null>) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / BOARD_OUTER_WIDTH)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return scale
}

interface Props {
  highscore: HighscoreStore
  /** The hub's daily challenge: every deal (also New game) is the daily's. */
  daily?: Daily
}

function App({ highscore, daily }: Props) {
  const dispatch = useAppDispatch()
  const startingDeck = useAppSelector(selectStartingDeck)
  const topRightDeck = useAppSelector(selectTopRightDeck)
  const isWon = useAppSelector(selectIsWon)
  const appRef = useRef<HTMLDivElement>(null)
  const scale = useFitScale(appRef)

  // A fresh PRNG per deal, so every daily deal (also New game) is the same one; Math.random is
  // read on each deal, so tests that replace it still get their deal.
  const makeRandom = useCallback(() => (daily ? mulberry32(daily.seed) : Math.random), [daily])

  useEffect(() => {
    dispatch(initializeGame(firstDeal(makeRandom())))
  }, [dispatch, makeRandom])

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

  const startNewGame = useCallback(() => dispatch(initializeGame(newGame(makeRandom()))), [dispatch, makeRandom])

  return (
    <div className="App" ref={appRef}>
      {/* Mouse drags use the HTML5 backend; the first touch switches to the touch backend. */}
      <DndProvider options={HTML5toTouch}>
        <PlayingCardPreview scale={scale} />
        {/* On narrow screens (phones) the fixed-width board is zoomed out to fit; zoom (unlike a
            transform) also shrinks the space it takes up, so the page does not scroll sideways. */}
        <Stack
          spacing={3}
          className="board"
          sx={{ width: BOARD_WIDTH, flexShrink: 0, margin: "20px auto", padding: `${BOARD_PADDING}px`, zoom: scale }}
        >
          <GameBar onNewGame={startNewGame} daily={daily} />
          <Stack spacing={8}>
            <TopRow topRightDeck={topRightDeck} />
            <StartingBoard startingDeck={startingDeck} />
          </Stack>
          {isWon && <WinDialog highscore={highscore} onNewGame={startNewGame} variant={daily && dailyVariant(daily)} />}
        </Stack>
      </DndProvider>
    </div>
  )
}

export default App
