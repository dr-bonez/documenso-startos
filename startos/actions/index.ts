import { sdk } from '../sdk'
import { getCredentials } from './getCredentials'
import { setPrimaryUrl } from './setPrimaryUrl'
import { setSmtp } from './setSmtp'
import { setSignupPolicy } from './setSignupPolicy'
import { promoteAdmin } from './promoteAdmin'
import { resetUser } from './resetUser'

export const actions = sdk.Actions.of()
  .addAction(resetUser)
  .addAction(promoteAdmin)
  .addAction(setPrimaryUrl)
  .addAction(setSignupPolicy)
  .addAction(setSmtp)
  .addAction(getCredentials)
