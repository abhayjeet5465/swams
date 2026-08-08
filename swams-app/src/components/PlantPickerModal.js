import React from 'react';
import { View, Text, Modal, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../context/ThemeContext';
import { fonts, spacing, radius } from '../theme/theme';
import { haptics } from '../utils/haptics';

export default function PlantPickerModal({ visible, plants, onSelect, onClose }) {
  const handleSelect = (id) => {
    haptics.light();
    onSelect(id);
  };
  const { theme } = useAppTheme();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.colors.surfaceGlassStrong, borderColor: theme.colors.glassBorder }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.textPrimary, fontFamily: fonts.bodyBold }]}>
              Choose a plant
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.row, { borderTopColor: theme.colors.divider }]}
            onPress={() => handleSelect(null)}
          >
            <Text style={[styles.rowText, { color: theme.colors.textSecondary, fontFamily: fonts.body }]}>
              No plant assigned
            </Text>
          </TouchableOpacity>

          <FlatList
            data={plants}
            keyExtractor={(item) => item.id}
            style={{ maxHeight: 380 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.row, { borderTopColor: theme.colors.divider }]}
                onPress={() => handleSelect(item.id)}
              >
                <Text style={styles.icon}>{item.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowText, { color: theme.colors.textPrimary, fontFamily: fonts.bodyMedium }]}>
                    {item.name}
                    {item.custom ? ' (custom)' : ''}
                  </Text>
                  <Text style={{ fontSize: 11, color: theme.colors.textTertiary, fontFamily: fonts.body }}>
                    {item.waterNeed} water need · {item.idealMoistureMin}–{item.idealMoistureMax}%
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1.5,
    paddingBottom: 24,
    maxHeight: '75%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  title: { fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderTopWidth: 1,
  },
  icon: { fontSize: 20 },
  rowText: { fontSize: 13.5 },
});
