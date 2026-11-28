import React from "react"
import { Preview, type PreviewState } from "react-dnd-preview"
import { selectDraggedCards } from "../Reducers/GameReducer"
import { useAppSelector } from "../store"
import type { Card } from "../Types"
import { CardFace } from "./CardFace"
import { CARD_OFFSET } from "./layout"

interface Props {
  /** The board's zoom, so the dragged cards match the size of the cards on the board. */
  scale: number
}

export const PlayingCardPreview = React.memo(({ scale }: Props) => {
  const draggedCards = useAppSelector(selectDraggedCards)

  // react-dnd-preview >= 7 positions the preview through the `ref` it hands to the generator,
  // so the whole stack of dragged cards is wrapped in a single positioned element.
  const generatePreview = ({ ref, style, item }: PreviewState<{ card?: Card }>) => {
    // Tableau drags lift their cards into draggedCards; a waste card is not lifted, so show the dragged
    // item. Native drags (text, links, files dragged over the page) have no card and get no preview.
    const cards = draggedCards.length > 0 ? draggedCards : item.card ? [item.card] : []
    if (cards.length === 0) return <></>
    return (
      <div ref={ref as React.RefObject<HTMLDivElement>} style={{ ...style, zIndex: 50 }} data-testid="drag-preview">
        <div style={{ zoom: scale }}>
          {cards.map((card, idx) => (
            <div key={idx} style={{ position: "absolute", top: idx * CARD_OFFSET }}>
              <CardFace card={card} turned={!card.discovered} />
            </div>
          ))}
        </div>
      </div>
    )
  }
  return <Preview generator={generatePreview} />
})
