/**
 * Tests for the recorded `sealed_storage` deployments (`src/deployments.ts`): ids are full length, and prototype names or unknown networks throw instead of
 * resolving to something.
 */
import { describe, it, expect } from 'vitest'
import { SEAL_POLICIES_DEPLOYMENTS, sealPoliciesDeployment } from '../src/deployments.js'

describe('deployments', () => {
  // The version record a UI prints and a later version selector reads: generation, on-chain version, toolchain and a list with the current generation.
  it('records the generation, version and toolchain, and lists the current generation', () => {
    const t = sealPoliciesDeployment('testnet')
    expect(Number.isInteger(t.generation) && t.generation >= 1).toBe(true)
    expect(Number.isInteger(t.version) && t.version >= 1).toBe(true)
    expect(t.toolchain).toMatch(/^\d+\.\d+\.\d+$/)
    const current = t.generations.filter((g) => g.status === 'current')
    expect(current).toHaveLength(1)
    expect(current[0]).toEqual({ generation: t.generation, originalId: t.originalId, publishedAt: t.publishedAt, status: 'current' })
  })

  it('records testnet with full-length ids', () => {
    const t = sealPoliciesDeployment('testnet')
    expect(t.originalId).toMatch(/^0x[0-9a-f]{64}$/)
    expect(t.publishedAt).toMatch(/^0x[0-9a-f]{64}$/)
    expect(SEAL_POLICIES_DEPLOYMENTS.testnet).toBe(t)
  })

  // `Object.hasOwn` in the lookup is what makes these throw; a plain `[network]` would return a function.
  it('does not resolve Object prototype members as networks', () => {
    for (const name of ['constructor', 'toString', '__proto__']) {
      expect(() => sealPoliciesDeployment(name)).toThrow(/no sealed_storage deployment recorded/)
    }
  })

  it('throws for a network without a deployment', () => {
    expect(() => sealPoliciesDeployment('devnet')).toThrow(/no sealed_storage deployment recorded/)
  })
})
