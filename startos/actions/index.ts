import { sdk } from '../sdk'
import { getCredentials } from './getCredentials'
import { setWebappUrl } from './setWebappUrl'
import { setSmtp } from './setSmtp'

export const actions = sdk.Actions.of()
  .addAction(getCredentials)
  .addAction(setWebappUrl)
  .addAction(setSmtp)
