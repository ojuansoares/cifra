import 'dotenv/config'
import app from './app'
import { env } from './config/env'

app.listen(env.PORT, () => {
  console.log(`[CIFRA] API rodando em ${env.API_URL} (porta ${env.PORT})`)
})
