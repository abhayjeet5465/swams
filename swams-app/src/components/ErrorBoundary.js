import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

// Without this, a crash anywhere in the render tree shows as a silent
// blank screen in production-style Expo Go sessions — no red box, no
// indication anything went wrong. This makes the actual error and
// component stack visible so it can be reported/fixed instead of guessed at.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    console.error('[ErrorBoundary] caught:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.wrap}>
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={styles.title}>Something crashed</Text>
            <Text style={styles.message}>{String(this.state.error?.message || this.state.error)}</Text>
            {this.state.info?.componentStack && (
              <Text style={styles.stack}>{this.state.info.componentStack}</Text>
            )}
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#1a0e0e', paddingTop: 60 },
  scroll: { padding: 20 },
  title: { color: '#ff6b6b', fontSize: 20, fontWeight: '700', marginBottom: 12 },
  message: { color: '#ffd6d6', fontSize: 14, marginBottom: 16, lineHeight: 20 },
  stack: { color: '#c9a0a0', fontSize: 11, lineHeight: 16 },
});
