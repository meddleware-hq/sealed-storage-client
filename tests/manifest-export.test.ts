// Tests of the portable manifest export (FU-0186): it round-trips through the parser, writes only the known fields (never a stray secret), is byte-stable, refuses an invalid manifest and a
// manifest of another format version, and the published schema names the members the code writes.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SEALED_MANIFEST_SCHEMA, SealedManifestError, parseSealedManifest, sealedManifestToJson } from '../src/index.js'
import type { SealedManifest } from '../src/index.js'

/** A valid manifest with every optional member. */
const full: SealedManifest = { policyType: 'nft-gate', id: 'ab12cd34', blobId: 'blob-1', network: 'testnet', params: { gateId: '0x2' }, label: 'my file' }

describe('sealedManifestToJson', () => {
  // Written, read back, equal; the schema member leads and is dropped by the parser.
  it('round-trips through parseSealedManifest', () => {
    const text = sealedManifestToJson(full)
    expect(text.endsWith('}\n')).toBe(true)
    expect(Object.keys(JSON.parse(text))[0]).toBe('schema')
    expect(parseSealedManifest(text)).toEqual(full)
    const min: SealedManifest = { policyType: 'time-lock', id: 'ff', blobId: 'b', network: 'mainnet' }
    expect(parseSealedManifest(sealedManifestToJson(min))).toEqual(min)
  })

  // Two exports of one manifest are the same bytes, whatever the order of the input's members.
  it('is byte-stable', () => {
    const shuffled = { label: full.label, network: full.network, blobId: full.blobId, id: full.id, policyType: full.policyType, params: full.params } as SealedManifest
    expect(sealedManifestToJson(shuffled)).toBe(sealedManifestToJson(full))
  })

  // Nothing but the known fields leaves: a secret attached to the object is not written.
  it('writes only the known fields, so no key material can ride along', () => {
    const text = sealedManifestToJson({ ...full, privateKey: 'SECRET-KEY', plaintext: 'SECRET-TEXT' } as unknown as SealedManifest)
    expect(text).not.toContain('SECRET')
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(['blobId', 'id', 'label', 'network', 'params', 'policyType', 'schema'])
  })

  // An invalid manifest is refused at export, not discovered by the next person who imports it.
  it('refuses a manifest that would not read back', () => {
    expect(() => sealedManifestToJson({ ...full, id: 'xyz' })).toThrow(SealedManifestError)
    expect(() => sealedManifestToJson({ ...full, blobId: '' })).toThrow(SealedManifestError)
  })

  // A file of another version is not half-read.
  it('reads its own schema, a file without one, and refuses another', () => {
    expect(parseSealedManifest({ ...full, schema: SEALED_MANIFEST_SCHEMA })).toEqual(full)
    expect(parseSealedManifest(full)).toEqual(full)
    expect(() => parseSealedManifest({ ...full, schema: 'meddleware.sealed-manifest/2' })).toThrow(/unsupported schema/)
  })

  // The published schema names exactly the members the code writes and requires the four the parser requires.
  it('is described by the published schema', () => {
    const schema = JSON.parse(readFileSync(new URL('../schemas/sealed-manifest.schema.json', import.meta.url), 'utf8')) as { required: string[]; properties: Record<string, { const?: string }> }
    expect(schema.properties.schema?.const).toBe(SEALED_MANIFEST_SCHEMA)
    expect(Object.keys(JSON.parse(sealedManifestToJson(full))).sort()).toEqual(Object.keys(schema.properties).sort())
    expect([...schema.required].sort()).toEqual(['blobId', 'id', 'network', 'policyType'])
  })
})
