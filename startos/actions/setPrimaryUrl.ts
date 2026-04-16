import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { getUiUrls } from '../utils'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  url: Value.dynamicSelect(async ({ effects }) => {
    const urls = await getUiUrls(effects)
    return {
      name: i18n('Primary URL'),
      description: i18n(
        'API requests from the browser are made against this URL (not relative paths), so you MUST access Documenso from this exact origin - loading it on any other bound URL will break sign-in, document signing, and every API call.',
      ),
      values: urls.reduce(
        (obj, url) => ({ ...obj, [url]: url }),
        {} as Record<string, string>,
      ),
      default: '',
    }
  }),
})

export const setPrimaryUrl = sdk.Action.withInput(
  // id
  'set-primary-url',

  // metadata
  async ({ effects }) => ({
    name: i18n('Set Primary URL'),
    description: i18n(
      'Pick the single public URL Documenso will serve itself on. Documenso uses absolute URLs for all client-side API calls, so this is the only origin from which Documenso will actually work.',
    ),
    warning: i18n(
      'Documenso does not support multiple public URLs and does not use relative URLs. If you visit Documenso on any origin other than the one selected here, API calls will fail and you will not be able to sign in or sign documents. Restart the service after changing this.',
    ),
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  }),

  // form input specification
  inputSpec,

  // optionally pre-fill the input form
  async ({ effects }) => ({
    url: (await storeJson.read((s) => s.webappUrl).once()) || undefined,
  }),

  // the execution function
  async ({ effects, input }) => {
    await storeJson.merge(effects, { webappUrl: input.url || undefined })
  },
)
