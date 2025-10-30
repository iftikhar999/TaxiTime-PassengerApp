import React from 'react';
import { Modal, View, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, borderRadius, layout } from '../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Card from './Card';

const CustomModal = ({
  visible,
  onClose,
  children,
  style,
  ...props
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      {...props}
    >
      <View style={styles.overlay}>
        <Card style={[styles.modalCard, style]}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Icon name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
          {children}
        </Card>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: layout.screenPadding,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    padding: layout.screenPadding,
    borderRadius: borderRadius.xl,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 1,
  },
});

export default CustomModal;