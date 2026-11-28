import React from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const TABS = [
  { key: 'library', label: 'Biblioteca', icon: 'library-outline' },
  { key: 'settings', label: 'Ajustes', icon: 'settings-outline' },
];

export default function TabBar({ active, onChange, t }) {
  return (
    <View style={[styles.wrap, { backgroundColor: t.surface }]}>
      {TABS.map((tab) => {
        const on = tab.key === active;
        const color = on ? t.text : t.muted;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: on }}
            style={styles.item}
          >
            <Ionicons name={tab.icon} size={22} color={color} />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    height: 64,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  item: { alignItems: 'center', gap: 3, flex: 1 },
  label: { fontSize: 10 },
});
