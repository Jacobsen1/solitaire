import { createRoot } from 'react-dom/client'
import GameRoot from './GameRoot'
import { createLocalStorageStore } from '@jacobsen1/game-hub-sdk'

createRoot(document.getElementById('root')!).render(
  <GameRoot ctx={{ highscore: createLocalStorageStore(), basePath: import.meta.env.BASE_URL }} />
)
