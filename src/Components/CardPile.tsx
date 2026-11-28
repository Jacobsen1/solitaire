import React from "react"
import { Grid } from "@mui/material"
import { TABLEAU_SLOTS } from "../gameLogic"
import { selectDraggedCards } from "../Reducers/GameReducer"
import { useAppSelector } from "../store"
import type { Card } from "../Types"
import { CARD_OFFSET } from "./layout"
import { PlayingCard } from "./PlayingCard"

interface Props {
  cards: Card[]
  column: number
}

export const CardPile = React.memo(({ cards, column }: Props) => {
  // Cards lifted out of this pile by a drag stay mounted, hidden, until the drag ends: a touch
  // drag keeps sending its events to the element the finger went down on, and they stop
  // reaching the drag backend once that element is removed from the page.
  const draggedCards = useAppSelector(selectDraggedCards)
  const lifted = draggedCards[0]?.column === column ? draggedCards : []

  return (
    <>
      <Grid>
        <PlayingCard card={TABLEAU_SLOTS[column]} canDrag={false} canDrop={true} turned={false} />
      </Grid>
      {[...cards, ...lifted].map((card, idx) => {
        const isLifted = idx >= cards.length
        return (
          <Grid
            key={idx}
            className={card.discovered ? "pile" + card.column : ""}
            style={{
              position: "absolute",
              top: card.pos * CARD_OFFSET,
              overflow: "hidden",
              zIndex: 40,
              visibility: isLifted ? "hidden" : undefined,
            }}
          >
            <PlayingCard
              card={card}
              turned={!card.discovered}
              canDrop={idx === cards.length - 1}
              canDrag={card.discovered}
            />
          </Grid>
        )
      })}
    </>
  )
})
