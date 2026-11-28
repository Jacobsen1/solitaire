import { createSlice, original, type PayloadAction } from "@reduxjs/toolkit"
import type { Card, Deck } from "../Types"
import { dealIntoDraws, isComplete, isValidTopDeck, type Deal } from "../gameLogic"

/** Everything one undo step restores. */
type Position = Deal & {
  /** Index of the latest stock draw turned over to the waste (-1: none yet). */
  drawIndex: number
  moves: number
}

export type GameState = Position & {
  /** Tableau cards lifted out of their pile while they are being dragged. */
  draggedCards: Deck
  /** The position before the cards being dragged were lifted, recorded as the undo step if they are dropped. */
  beforeDrag: Position | null
  history: Position[]
  /** Epoch ms of the deal and of the winning move (null until the game is won). */
  startedAt: number
  finishedAt: number | null
}

type MovePayload = { fromCard: Card; toCard: Card }
/** `at` is stamped by the action creator, so reducers stay pure. */
type Timed<T> = T & { at: number }
const timed = <T,>(payload: T) => ({ payload: { ...payload, at: Date.now() } })

const initialState: GameState = {
  startingDeck: [],
  splitDeck: [],
  topRightDeck: [],
  drawIndex: -1,
  moves: 0,
  draggedCards: [],
  beforeDrag: null,
  history: [],
  startedAt: 0,
  finishedAt: null,
}

/** The position at the start of the current action (the undo step for a move made by it). */
function positionBefore(state: GameState): Position {
  const { startingDeck, splitDeck, topRightDeck, drawIndex, moves } = original(state)!
  return { startingDeck, splitDeck, topRightDeck, drawIndex, moves }
}

/** Records `before` as the undo step for a move just made, counts it and checks for a win. */
function commitMove(state: GameState, before: Position, at: number) {
  state.history.push(before)
  state.moves++
  if (state.topRightDeck.every(isComplete)) {
    state.finishedAt = at
  }
}

/** Only tableau cards are lifted; waste (isInGlobal) and foundation (isTop) cards use their own column/pos numbering. */
const isTableauCard = (card: Card) => !card.isInGlobal && !card.isTop

function revealTop(pile: Deck) {
  if (pile.length > 0) {
    pile[pile.length - 1].discovered = true
  }
}

/** Returns whether anything moved (dropping a run back on its own pile does not). */
function moveWithinTableau(state: GameState, { fromCard, toCard }: MovePayload): boolean {
  // Reveal the source pile's new top card before pushing: the target may be the same pile.
  revealTop(state.startingDeck[fromCard.column])
  const target = state.startingDeck[toCard.column]
  for (const card of state.draggedCards) {
    card.pos = target.length
    card.column = toCard.column
    target.push(card)
  }
  state.draggedCards = []
  return fromCard.column !== toCard.column
}

function moveFromWaste(state: GameState, { fromCard: dragged, toCard }: MovePayload): boolean {
  const fromCard = state.splitDeck[dragged.column].splice(dragged.pos)[0]
  fromCard.column = toCard.column
  fromCard.pos = toCard.pos + 1
  fromCard.isInGlobal = false
  if (toCard.isTop) {
    fromCard.isTop = true
    state.topRightDeck[toCard.column].push(fromCard)
  } else {
    state.startingDeck[toCard.column].push(fromCard)
  }
  return true
}

function moveToFoundation(state: GameState, { fromCard, toCard }: MovePayload): boolean {
  const pile = state.startingDeck[fromCard.column]
  const moved = state.draggedCards.length === 1
  if (!moved) {
    // only a single card can go to a foundation: put the stack back
    pile.push(...state.draggedCards)
  } else {
    const card = state.draggedCards[0]
    revealTop(pile)
    card.isTop = true
    card.column = toCard.column
    state.topRightDeck[toCard.column].push(card)
  }
  state.draggedCards = []
  return moved
}

const gameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    initializeGame: {
      reducer: (_state, { payload }: PayloadAction<Timed<Deal>>): GameState => ({
        ...initialState,
        startingDeck: payload.startingDeck,
        splitDeck: payload.splitDeck,
        topRightDeck: payload.topRightDeck,
        startedAt: payload.at,
      }),
      prepare: timed<Deal>,
    },
    /** A card (and any cards on top of it) was dropped on `toCard`. */
    dropCards: {
      reducer(state, { payload }: PayloadAction<Timed<MovePayload>>) {
        const before = original(state)!.beforeDrag ?? positionBefore(state)
        state.beforeDrag = null
        let moved: boolean
        if (payload.toCard.isTop && !payload.fromCard.isInGlobal) {
          moved = moveToFoundation(state, payload)
        } else if (payload.fromCard.isInGlobal) {
          moved = moveFromWaste(state, payload)
        } else {
          moved = moveWithinTableau(state, payload)
        }
        if (moved) commitMove(state, before, payload.at)
      },
      prepare: timed<MovePayload>,
    },
    /** Double-click: move the top card of a tableau pile or the waste to a foundation it fits on. */
    sendToFoundation: {
      reducer(state, { payload: card }: PayloadAction<Timed<Card>>) {
        const pile = card.isInGlobal ? state.splitDeck[card.column] : state.startingDeck[card.column]
        const top = pile?.[pile.length - 1]
        if (card.isTop || !top || top.suit !== card.suit || top.value !== card.value) return
        const target = state.topRightDeck.findIndex((foundation) => isValidTopDeck(top, foundation[foundation.length - 1]))
        if (target === -1) return

        const before = positionBefore(state)
        pile.pop()
        if (!card.isInGlobal) revealTop(pile)
        const foundation = state.topRightDeck[target]
        Object.assign(top, { isTop: true, isInGlobal: false, column: target, pos: foundation.length })
        foundation.push(top)
        commitMove(state, before, card.at)
      },
      prepare: timed<Card>,
    },
    /** Click on the stock: turn over the next draw, or turn the whole waste back into the stock. */
    drawFromStock(state) {
      if (state.splitDeck.every((draw) => draw.length === 0)) return
      const before = positionBefore(state)
      if (state.drawIndex >= state.splitDeck.length - 1) {
        state.splitDeck = dealIntoDraws([...state.splitDeck].reverse().flat())
        state.drawIndex = -1
      } else {
        state.drawIndex++
      }
      commitMove(state, before, 0)
    },
    undo(state) {
      const previous = original(state)!.history.at(-1)
      if (!previous || state.finishedAt !== null) return
      state.history.pop()
      Object.assign(state, previous)
      state.draggedCards = []
      state.beforeDrag = null
    },
    /** Drag started: lift the card and everything on top of it out of its tableau pile. */
    liftCards(state, { payload: card }: PayloadAction<Card>) {
      if (isTableauCard(card)) {
        state.beforeDrag = positionBefore(state)
        state.draggedCards = state.startingDeck[card.column].splice(card.pos)
      }
    },
    /** Drag cancelled: put the lifted cards back. */
    restoreCards(state, { payload: card }: PayloadAction<Card>) {
      if (isTableauCard(card)) {
        state.startingDeck[card.column].push(...state.draggedCards)
        state.draggedCards = []
        state.beforeDrag = null
      }
    },
  },
})

export const { initializeGame, dropCards, sendToFoundation, drawFromStock, undo, liftCards, restoreCards } = gameSlice.actions
export const GameReducer = gameSlice.reducer

export const selectStartingDeck = (state: GameState) => state.startingDeck
export const selectSplitDeck = (state: GameState) => state.splitDeck
export const selectTopRightDeck = (state: GameState) => state.topRightDeck
export const selectDraggedCards = (state: GameState) => state.draggedCards
export const selectDrawIndex = (state: GameState) => state.drawIndex
export const selectMoves = (state: GameState) => state.moves
export const selectCanUndo = (state: GameState) => state.history.length > 0 && state.finishedAt === null
export const selectStartedAt = (state: GameState) => state.startedAt
export const selectFinishedAt = (state: GameState) => state.finishedAt
export const selectIsWon = (state: GameState) => state.finishedAt !== null
