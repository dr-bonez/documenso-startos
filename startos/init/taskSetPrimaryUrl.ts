import { setPrimaryUrl } from '../actions/setPrimaryUrl'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { getUiUrls } from '../utils'

// Documenso bakes NEXT_PUBLIC_WEBAPP_URL into its client bundle and uses it
// for every browser-side API call, so the service is non-functional until the
// user has chosen which of their bound interface URLs to serve on. Surface
// this as a critical task on install and any time the stored URL is no longer
// available (e.g. a Tor onion was regenerated or a custom domain was removed).
export const taskSetPrimaryUrl = sdk.setupOnInit(async (effects) => {
  const availableUrls = await getUiUrls(effects)
  const url = await storeJson.read((s) => s.webappUrl).const(effects)

  if (!url) {
    await sdk.action.createOwnTask(effects, setPrimaryUrl, 'critical', {
      reason: i18n(
        "Choose Documenso's primary URL. Documenso only works when accessed from this exact origin - every other bound URL will break sign-in and signing.",
      ),
    })
  } else if (!availableUrls.includes(url)) {
    await sdk.action.createOwnTask(effects, setPrimaryUrl, 'critical', {
      reason: i18n(
        "Documenso's previous primary URL is no longer available. Select a new one before starting the service.",
      ),
    })
  }
})
