/** Card width in px (keep in sync with --card-width in CSS/PlayingCard.css). */
export const CARD_WIDTH = 100
/** Vertical offset between stacked cards in a tableau pile and in the drag preview, in px. */
export const CARD_OFFSET = 43
/** Horizontal gap between the 7 tableau piles, in px. */
export const PILE_GAP = 16
/** Width of the board: 7 piles side by side. The board has a fixed width so it
 * lays out the same in any container (standalone page or the game hub). */
export const BOARD_WIDTH = 7 * CARD_WIDTH + 6 * PILE_GAP
/** Padding around the board, in px. */
export const BOARD_PADDING = 32
/** Full width the board needs to show at its natural size. Narrower containers (phones) scale it down. */
export const BOARD_OUTER_WIDTH = BOARD_WIDTH + 2 * BOARD_PADDING
