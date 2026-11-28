import './index.css'

import { StrictMode } from 'react'
import { Provider } from 'react-redux'
import App from './App'
import type { GameContext } from '@jacobsen1/game-hub-sdk'
import { store } from './store'

/** Everything the game needs around <App/>, shared by the standalone page and the hub. */
export default function GameRoot(_props: { ctx: GameContext }) {
  return (
    <Provider store={store}>
      <StrictMode>
        <div className="game-solitaire">
          <App />
        </div>
      </StrictMode>
    </Provider>
  )
}
