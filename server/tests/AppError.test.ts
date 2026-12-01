import { AppError } from '../src/shared/AppError'

describe('AppError', () => {
  it('deve criar erro com statusCode e code', () => {
    const err = new AppError('teste', 400, 'VALIDATION')
    expect(err.message).toBe('teste')
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe('VALIDATION')
    expect(err).toBeInstanceOf(Error)
  })

  it('deve usar statusCode 500 por padrão', () => {
    const err = new AppError('algo falhou')
    expect(err.statusCode).toBe(500)
  })
})
