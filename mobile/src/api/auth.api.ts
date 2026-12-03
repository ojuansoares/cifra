import { api, apiErrorMessage } from './axios'

export type AuthUserDto = {
  id: string
  email: string
  name: string
}

export type AuthSessionResponse = {
  accessToken: string | null
  refreshToken: string | null
  user: AuthUserDto
  needsEmailConfirmation?: boolean
  message?: string
}

export async function registerApi(payload: {
  name: string
  email: string
  password: string
}): Promise<AuthSessionResponse> {
  try {
    const { data } = await api.post<AuthSessionResponse>('/auth/register', payload)
    return data
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao cadastrar'))
  }
}

export async function loginApi(payload: {
  email: string
  password: string
}): Promise<AuthSessionResponse> {
  try {
    const { data } = await api.post<AuthSessionResponse>('/auth/login', payload)
    return data
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Falha ao realizar login'))
  }
}

export async function meApi(): Promise<AuthUserDto> {
  try {
    const { data } = await api.get<{ user: AuthUserDto }>('/auth/me')
    return data.user
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Erro ao carregar usuário'))
  }
}

export async function forgotPasswordApi(email: string): Promise<{ message: string }> {
  try {
    const { data } = await api.post<{ message: string }>('/auth/forgot-password', {
      email,
    })
    return data
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Não foi possível enviar o email'))
  }
}

export async function resendConfirmationApi(email: string): Promise<{ message: string }> {
  try {
    const { data } = await api.post<{ message: string }>('/auth/resend-confirmation', {
      email,
    })
    return data
  } catch (err: any) {
    throw new Error(apiErrorMessage(err, 'Não foi possível reenviar o email'))
  }
}

