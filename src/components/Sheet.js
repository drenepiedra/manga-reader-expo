import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Sheet({ visible, onClose, t, title, children, scroll = false }) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [mounted, setMounted] = useState(Boolean(visible));
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.stopAnimation();
      Animated.timing(progress, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      progress.stopAnimation();
      Animated.timing(progress, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible]);

  const content = (
    <>
      <View style={[styles.handle, { backgroundColor: t.line }]} />
      {title ? (
        <Text numberOfLines={2} style={[styles.title, { color: t.text }]}>
          {title}
        </Text>
      ) : null}
      {children}
    </>
  );

  if (!mounted) return null;

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [Math.max(windowHeight, 420), 0],
  });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFillObject, styles.dim, { opacity: progress }]}
          />
          <Animated.View
            style={[
              styles.sheet,
              {
                backgroundColor: t.surface,
                paddingBottom: 28 + insets.bottom,
                transform: [{ translateY }],
              },
            ]}
          >
            <Pressable onPress={() => {}} style={styles.sheetInner}>
              {scroll ? (
                <ScrollView
                  style={{ maxHeight: Math.min(440, windowHeight - insets.bottom - 80) }}
                  showsVerticalScrollIndicator={false}
                >
                  {content}
                </ScrollView>
              ) : (
                content
              )}
            </Pressable>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dim: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetInner: {
    width: '100%',
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
});
