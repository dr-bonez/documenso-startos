import { VersionInfo, IMPOSSIBLE } from '@start9labs/start-sdk'

export const v_2_8_1 = VersionInfo.of({
  version: '2.8.1:0',
  releaseNotes: {
    en_US: 'Initial StartOS release - packages upstream Documenso v2.8.1.',
    es_ES:
      'Versión inicial para StartOS - empaqueta Documenso v2.8.1 de origen.',
    de_DE:
      'Erste StartOS-Veröffentlichung - verpackt Documenso v2.8.1 aus dem Upstream.',
    pl_PL:
      'Pierwsze wydanie dla StartOS - pakuje Documenso v2.8.1 z upstream.',
    fr_FR:
      'Première version StartOS - empaquette Documenso v2.8.1 en amont.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
