import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

interface Props {
  children: React.ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[CIFRA][ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Algo deu errado</Text>
          <Text style={styles.message}>
            Ocorreu um erro inesperado. Reinicie o aplicativo para continuar.
          </Text>
        </View>
      )
    }

    return this.props.children
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#022C22',
    padding: 24,
    gap: 8,
  },
  title: {
    color: '#ECFDF5',
    fontSize: 20,
    fontWeight: '800',
  },
  message: {
    color: '#6EE7B7',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
})
