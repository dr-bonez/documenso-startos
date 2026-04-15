import { setupManifest } from '@start9labs/start-sdk'
import { alertUninstall, long, short } from './i18n'

export const manifest = setupManifest({
  id: 'documenso',
  title: 'Documenso',
  license: 'AGPL-3.0',
  packageRepo: 'https://github.com/Start9Labs/documenso-startos',
  upstreamRepo: 'https://github.com/documenso/documenso',
  marketingUrl: 'https://documenso.com/',
  donationUrl: null,
  docsUrls: ['https://docs.documenso.com/'],
  description: { short, long },
  volumes: ['startos', 'db', 'main'],
  images: {
    main: {
      source: {
        dockerTag: 'documenso/documenso:v2.8.1',
      },
      arch: ['x86_64', 'aarch64'],
    },
    postgres: {
      source: {
        dockerTag: 'postgres:16-alpine',
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
  alerts: {
    install: null,
    update: null,
    uninstall: alertUninstall,
    restore: null,
    start: null,
    stop: null,
  },
  dependencies: {},
})
