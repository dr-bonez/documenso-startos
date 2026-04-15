import { VersionInfo, IMPOSSIBLE } from '@start9labs/start-sdk'

export const v_2_8_1 = VersionInfo.of({
  version: '2.8.1:0',
  releaseNotes: {
    en_US: 'Initial StartOS release — packages upstream Documenso v2.8.1.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
