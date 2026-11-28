import { createReactMount } from '@jacobsen1/game-hub-sdk/react'
import GameRoot from './GameRoot'

/** Entry point for the game hub (exposed as `solitaire/mount`). */
export const mount = createReactMount(GameRoot)
