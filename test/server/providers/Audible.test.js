const Audible = require('../../../server/providers/Audible')
const { expect } = require('chai')
const sinon = require('sinon')
const axios = require('axios').default

describe('Audible', () => {
  let audible

  beforeEach(() => {
    audible = new Audible()
  })

  describe('lookupByAsin', () => {
    let get

    beforeEach(() => {
      get = sinon.stub(axios, 'get')
    })

    afterEach(() => {
      get.restore()
    })

    it('fetches and normalizes metadata directly from Audnexus for the selected region', async () => {
      get.resolves({ data: { asin: 'B012345678', summary: 'Description', isbn: '123', genres: [{ type: 'tag', name: 'Fiction' }] } })

      const result = await audible.lookupByAsin('b012345678', 'fr')

      expect(result).to.include({ asin: 'B012345678', description: 'Description', isbn: '123' })
      expect(result.tags).to.deep.equal(['Fiction'])
      expect(result).not.to.have.property('explicit')
      sinon.assert.calledOnceWithExactly(get, 'https://api.audnex.us/books/B012345678?region=fr', { timeout: 10000 })
    })

    it('does not fall back to the Audible catalog on a miss', async () => {
      get.rejects(new Error('Not found'))

      expect(await audible.lookupByAsin('B012345678', 'fr')).to.equal(null)
      sinon.assert.calledOnceWithExactly(get, 'https://api.audnex.us/books/B012345678?region=fr', { timeout: 10000 })
    })
  })

  describe('cleanSeriesSequence', () => {
    it('should return an empty string if sequence is falsy', () => {
      const result = audible.cleanSeriesSequence('Series Name', null)
      expect(result).to.equal('')
    })

    it('should return the sequence as is if it does not contain a number', () => {
      const result = audible.cleanSeriesSequence('Series Name', 'part a')
      expect(result).to.equal('part a')
    })

    it('should return the sequence as is if contains just a number', () => {
      const result = audible.cleanSeriesSequence('Series Name', '2')
      expect(result).to.equal('2')
    })

    it('should return the sequence as is if contains just a number with decimals', () => {
      const result = audible.cleanSeriesSequence('Series Name', '2.3')
      expect(result).to.equal('2.3')
    })

    it('should extract and return the first number from the sequence', () => {
      const result = audible.cleanSeriesSequence('Series Name', 'Book 1')
      expect(result).to.equal('1')
    })

    it('should extract and return the number with decimals from the sequence', () => {
      const result = audible.cleanSeriesSequence('Series Name', 'Book 1.5')
      expect(result).to.equal('1.5')
    })

    it('should extract and return the number even if it has no leading zero', () => {
      const result = audible.cleanSeriesSequence('Series Name', 'Book .5')
      expect(result).to.equal('.5')
    })
  })

  describe('cleanResult', () => {
    const baseItem = {
      title: 'Some Book',
      formatType: 'unabridged'
    }

    it('should set explicit to true when isAdult is true', () => {
      const result = audible.cleanResult({ ...baseItem, isAdult: true })
      expect(result.explicit).to.equal(true)
    })

    it('should set explicit to false when isAdult is false', () => {
      const result = audible.cleanResult({ ...baseItem, isAdult: false })
      expect(result.explicit).to.equal(false)
    })

    it('should set explicit to false when isAdult is not present', () => {
      const result = audible.cleanResult({ ...baseItem })
      expect(result.explicit).to.equal(false)
    })
  })
})