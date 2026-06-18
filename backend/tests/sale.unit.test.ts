import { describe, expect, it } from 'vitest'
import { saleStatus, validUserId, HTTP } from '../src/routes/sale.js'

describe('saleStatus', () => {
  const start = 1000
  const end = 2000
  it('before start is upcoming', () => expect(saleStatus(999, start, end)).toBe('upcoming'))
  it('at start is active', () => expect(saleStatus(1000, start, end)).toBe('active'))
  it('inside window is active', () => expect(saleStatus(1500, start, end)).toBe('active'))
  it('at end is active', () => expect(saleStatus(2000, start, end)).toBe('active'))
  it('after end is ended', () => expect(saleStatus(2001, start, end)).toBe('ended'))
})

describe('result -> HTTP status', () => {
  it('success and already_purchased are 200', () => {
    expect(HTTP.success).toBe(200)
    expect(HTTP.already_purchased).toBe(200)
  })
  it('sold_out and not_active are 409', () => {
    expect(HTTP.sold_out).toBe(409)
    expect(HTTP.not_active).toBe(409)
  })
})

describe('validUserId', () => {
  it('accepts a normal id and trims it', () => expect(validUserId('  neo ')).toBe('neo'))
  it('rejects missing / empty / blank', () => {
    expect(validUserId(undefined)).toBeNull()
    expect(validUserId('')).toBeNull()
    expect(validUserId('   ')).toBeNull()
  })
  it('rejects non-strings', () => {
    expect(validUserId(42)).toBeNull()
    expect(validUserId({ userId: 'x' })).toBeNull()
  })
  it('rejects over-long ids', () => expect(validUserId('x'.repeat(101))).toBeNull())
})
