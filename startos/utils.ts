// Shared constants and utilities for the Documenso package
import { T } from '@start9labs/start-sdk'
import { sdk } from './sdk'

export const uiPort = 3000
export const postgresPort = 5432
export const postgresUser = 'documenso'
export const postgresDb = 'documenso'
export const certMountpoint = '/opt/documenso'
export const certPath = `${certMountpoint}/cert.p12`

export async function getUiUrls(effects: T.Effects): Promise<string[]> {
  return sdk.serviceInterface
    .getOwn(effects, 'ui', (i) => i?.addressInfo?.nonLocal.format() || [])
    .const()
}
