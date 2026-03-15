import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, Modal, RefreshControl, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/utils/api';
import { Colors, Spacing, BorderRadius, FontSize, Fonts, Shadows } from '../../src/constants/theme';

export default function UsersScreen() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [createForm, setCreateForm] = useState({
  name: '',
  email: '',
  password: '',
  role: 'admin'
});
  const [editForm, setEditForm] = useState({ name: '', email: '', role: '' });
  const [filter, setFilter] = useState<'all' | 'admin' | 'customer'>('all');

  const loadData = useCallback(async () => {
    try {
      const data = await api.getAllUsers();
      setUsers(data);
    } catch {}
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const filteredUsers = users.filter((u) => {
    if (filter === 'all') return true;
    return u.role === filter;
  });

  const handleCreateUser = async () => {
  if (!createForm.name || !createForm.email || !createForm.password) {
    Alert.alert('Error', 'Completa todos los campos');
    return;
  }

  if (createForm.password.length < 6) {
    Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
    return;
  }

  setLoading(true);

  try {
    const email = createForm.email.trim().toLowerCase();
    const name = createForm.name.trim();

    if (createForm.role === 'admin') {
      await api.createAdmin(email, createForm.password, name);
    } else {
      await api.createCustomer(email, createForm.password, name);
    }

    setShowCreateModal(false);
    setCreateForm({ name: '', email: '', password: '', role: 'admin' });

    await loadData();

    Alert.alert(
      'Éxito',
      createForm.role === 'admin'
        ? 'Administrador creado'
        : 'Cliente creado'
    );

  } catch (err: any) {
    Alert.alert('Error', err.message);
  } finally {
    setLoading(false);
  }
};

  const openEdit = (u: any) => {
    setEditingUser(u);
    setEditForm({ name: u.name, email: u.email, role: u.role });
    setShowEditModal(true);
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    setLoading(true);
    try {
      const updates: any = {};
      if (editForm.name !== editingUser.name) updates.name = editForm.name;
      if (editForm.email !== editingUser.email) updates.email = editForm.email.trim().toLowerCase();
      if (editForm.role !== editingUser.role) updates.role = editForm.role;
      if (Object.keys(updates).length === 0) {
        Alert.alert('Sin cambios', 'No se han modificado campos');
        setLoading(false);
        return;
      }
      await api.updateUser(editingUser.id, updates);
      setShowEditModal(false);
      setEditingUser(null);
      await loadData();
      Alert.alert('Éxito', 'Usuario actualizado');
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (u: any) => {
    if (u.id === currentAdmin?.id) {
      Alert.alert('Error', 'No puedes eliminarte a ti mismo');
      return;
    }
    Alert.alert('Eliminar Usuario', `¿Eliminar "${u.name}"?\n\nSe eliminarán sus puntos, canjes e historial.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteUser(u.id);
            await loadData();
            Alert.alert('Eliminado', 'Usuario eliminado correctamente');
          } catch (err: any) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const handleResetPassword = (u: any) => {
    Alert.prompt
      ? Alert.prompt(
          'Nueva Contraseña',
          `Ingresa la nueva contraseña para ${u.name}:`,
          async (newPassword: string) => {
            if (!newPassword || newPassword.length < 6) {
              Alert.alert('Error', 'Mínimo 6 caracteres');
              return;
            }
            try {
              await api.resetPassword(u.id, newPassword);
              Alert.alert('Éxito', `Contraseña de ${u.name} actualizada`);
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
          'secure-text'
        )
      : promptResetPassword(u);
  };

  const [resetModal, setResetModal] = useState(false);
  const [resetUser, setResetUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');

  const promptResetPassword = (u: any) => {
    setResetUser(u);
    setNewPassword('');
    setResetModal(true);
  };

  const confirmResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      Alert.alert('Error', 'Mínimo 6 caracteres');
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(resetUser.id, newPassword);
      Alert.alert('Éxito', `Contraseña de ${resetUser.name} actualizada`);
      setResetModal(false);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const adminCount = users.filter(u => u.role === 'admin').length;
  const customerCount = users.filter(u => u.role === 'customer').length;

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Feather name="users" size={18} color={Colors.primary} />
            <Text style={styles.statValue}>{users.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Feather name="shield" size={18} color="#7C3AED" />
            <Text style={styles.statValue}>{adminCount}</Text>
            <Text style={styles.statLabel}>Admins</Text>
          </View>
          <View style={styles.statCard}>
            <Feather name="user" size={18} color={Colors.success} />
            <Text style={styles.statValue}>{customerCount}</Text>
            <Text style={styles.statLabel}>Clientes</Text>
          </View>
        </View>

        {/* Filter */}
        <View style={styles.filterRow}>
          {(['all', 'admin', 'customer'] as const).map((f) => (
            <TouchableOpacity
              key={f}
              testID={`filter-${f}`}
              style={[styles.filterChip, filter === f && styles.filterChipActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f === 'all' ? 'Todos' : f === 'admin' ? 'Admins' : 'Clientes'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* User List */}
        {filteredUsers.map((u) => (
          <View key={u.id} testID={`user-card-${u.id}`} style={styles.userCard}>
            <View style={styles.userHeader}>
              <View style={[styles.avatar, u.role === 'admin' ? styles.avatarAdmin : styles.avatarCustomer]}>
                <Text style={styles.avatarText}>{u.name?.charAt(0)?.toUpperCase()}</Text>
              </View>
              <View style={styles.userInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.userName}>{u.name}</Text>
                  <View style={[styles.roleBadge, u.role === 'admin' ? styles.badgeAdmin : styles.badgeCustomer]}>
                    <Text style={[styles.roleText, u.role === 'admin' ? styles.roleAdmin : styles.roleCustomer]}>
                      {u.role === 'admin' ? 'Admin' : 'Cliente'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.userEmail}>{u.email}</Text>
                {u.role === 'customer' && (
                  <Text style={styles.userPoints}>{u.points} puntos</Text>
                )}
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity testID={`edit-user-${u.id}`} style={styles.actionBtn} onPress={() => openEdit(u)}>
                <Feather name="edit-2" size={16} color={Colors.primary} />
                <Text style={styles.actionBtnText}>Editar</Text>
              </TouchableOpacity>
              {u.id !== currentAdmin?.id && (
                <TouchableOpacity testID={`delete-user-${u.id}`} style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(u)}>
                  <Feather name="trash-2" size={16} color={Colors.error} />
                  <Text style={[styles.actionBtnText, { color: Colors.error }]}>Eliminar</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity testID={`reset-pw-${u.id}`} style={[styles.actionBtn, { backgroundColor: '#FEF3C7' }]} onPress={() => handleResetPassword(u)}>
                <Feather name="key" size={16} color="#D97706" />
                <Text style={[styles.actionBtnText, { color: '#D97706' }]}>Contraseña</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* FAB - Create Admin */}
      <TouchableOpacity testID="create-admin-fab" style={styles.fab} onPress={() => setShowCreateModal(true)}>
        <Feather name="user-plus" size={24} color={Colors.primaryForeground} />
      </TouchableOpacity>

      {/* Create Admin Modal */}
      <Modal visible={showCreateModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
  {createForm.role === 'admin' ? 'Nuevo Administrador' : 'Nuevo Cliente'}
</Text>
              <TouchableOpacity testID="close-create-modal" onPress={() => setShowCreateModal(false)}>
                <Feather name="x" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput testID="admin-name-input" style={styles.input} placeholder="Nombre completo" placeholderTextColor={Colors.textSecondary} value={createForm.name} onChangeText={(v) => setCreateForm(p => ({ ...p, name: v }))} />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput testID="admin-email-input" style={styles.input} placeholder="email@esencia.com" placeholderTextColor={Colors.textSecondary} value={createForm.email} onChangeText={(v) => setCreateForm(p => ({ ...p, email: v }))} keyboardType="email-address" autoCapitalize="none" />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Contraseña</Text>
              <TextInput testID="admin-password-input" style={styles.input} placeholder="Mínimo 6 caracteres" placeholderTextColor={Colors.textSecondary} value={createForm.password} onChangeText={(v) => setCreateForm(p => ({ ...p, password: v }))} secureTextEntry />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Rol</Text>
              <View style={styles.roleSelector}>
                {(['customer', 'admin'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    testID={`role-${r}`}
                    style={[styles.roleOption, createForm.role === r && styles.roleOptionActive]}
                    onPress={() => setCreateForm(p => ({ ...p, role: r }))}
                  >
                    <Feather name={r === 'admin' ? 'shield' : 'user'} size={18} color={createForm.role === r ? Colors.primaryForeground : Colors.textPrimary} />
                    <Text style={[styles.roleOptionText, createForm.role === r && styles.roleOptionTextActive]}>
                      {r === 'admin' ? 'Administrador' : 'Cliente'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity testID="create-admin-submit" style={[styles.submitBtn, loading && styles.btnDisabled]} onPress={handleCreateUser} disabled={loading}>
              {loading ? <ActivityIndicator color={Colors.primaryForeground} /> : <Text style={styles.submitText}>
  {createForm.role === 'admin' ? 'Crear Administrador' : 'Crear Cliente'}
</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit User Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Usuario</Text>
              <TouchableOpacity testID="close-edit-modal" onPress={() => setShowEditModal(false)}>
                <Feather name="x" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput testID="edit-name-input" style={styles.input} value={editForm.name} onChangeText={(v) => setEditForm(p => ({ ...p, name: v }))} />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput testID="edit-email-input" style={styles.input} value={editForm.email} onChangeText={(v) => setEditForm(p => ({ ...p, email: v }))} keyboardType="email-address" autoCapitalize="none" />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Rol</Text>
              <View style={styles.roleSelector}>
                {(['customer', 'admin'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    testID={`role-${r}`}
                    style={[styles.roleOption, editForm.role === r && styles.roleOptionActive]}
                    onPress={() => setEditForm(p => ({ ...p, role: r }))}
                  >
                    <Feather name={r === 'admin' ? 'shield' : 'user'} size={18} color={editForm.role === r ? Colors.primaryForeground : Colors.textPrimary} />
                    <Text style={[styles.roleOptionText, editForm.role === r && styles.roleOptionTextActive]}>
                      {r === 'admin' ? 'Administrador' : 'Cliente'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity testID="update-user-submit" style={[styles.submitBtn, loading && styles.btnDisabled]} onPress={handleUpdateUser} disabled={loading}>
              {loading ? <ActivityIndicator color={Colors.primaryForeground} /> : <Text style={styles.submitText}>Guardar Cambios</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {/* Reset Password Modal */}
      <Modal visible={resetModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Resetear Contraseña</Text>
              <TouchableOpacity testID="close-reset-modal" onPress={() => setResetModal(false)}>
                <Feather name="x" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontFamily: Fonts.body, fontSize: FontSize.small, color: Colors.textSecondary, marginBottom: Spacing.m }}>
              Nueva contraseña para: <Text style={{ fontFamily: Fonts.bodyBold }}>{resetUser?.name}</Text>
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nueva Contraseña</Text>
              <TextInput testID="new-password-input" style={styles.input} placeholder="Mínimo 6 caracteres" placeholderTextColor={Colors.textSecondary} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
            </View>
            <TouchableOpacity testID="confirm-reset-pw" style={[styles.submitBtn, loading && styles.btnDisabled]} onPress={confirmResetPassword} disabled={loading}>
              {loading ? <ActivityIndicator color={Colors.primaryForeground} /> : <Text style={styles.submitText}>Cambiar Contraseña</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  content: { padding: Spacing.containerPadding, paddingBottom: 100 },
  statsRow: { flexDirection: 'row', gap: Spacing.s, marginBottom: Spacing.m },
  statCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: BorderRadius.m, padding: Spacing.m, alignItems: 'center', ...Shadows.soft },
  statValue: { fontFamily: Fonts.heading, fontSize: FontSize.h2, color: Colors.textPrimary, marginTop: Spacing.xs },
  statLabel: { fontFamily: Fonts.caption, fontSize: FontSize.caption, color: Colors.textSecondary, marginTop: 2 },
  filterRow: { flexDirection: 'row', gap: Spacing.s, marginBottom: Spacing.m },
  filterChip: { paddingHorizontal: Spacing.m, paddingVertical: Spacing.s, borderRadius: BorderRadius.pill, backgroundColor: Colors.surfaceHighlight },
  filterChipActive: { backgroundColor: Colors.secondary },
  filterText: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.textPrimary },
  filterTextActive: { color: Colors.primaryForeground },
  userCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.m, padding: Spacing.m, marginBottom: Spacing.s, ...Shadows.soft },
  userHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.s },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: Spacing.m },
  avatarAdmin: { backgroundColor: '#7C3AED' },
  avatarCustomer: { backgroundColor: Colors.secondary },
  avatarText: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: '#FFF' },
  userInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.s },
  userName: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: Colors.textPrimary },
  roleBadge: { borderRadius: BorderRadius.pill, paddingHorizontal: Spacing.s, paddingVertical: 2 },
  badgeAdmin: { backgroundColor: '#F3E8FF' },
  badgeCustomer: { backgroundColor: '#E8F5E9' },
  roleText: { fontFamily: Fonts.caption, fontSize: 10 },
  roleAdmin: { color: '#7C3AED' },
  roleCustomer: { color: Colors.success },
  userEmail: { fontFamily: Fonts.body, fontSize: FontSize.caption, color: Colors.textSecondary, marginTop: 2 },
  userPoints: { fontFamily: Fonts.caption, fontSize: FontSize.caption, color: Colors.accent, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: Spacing.s, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.s },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.m, paddingVertical: Spacing.xs, borderRadius: BorderRadius.pill, backgroundColor: Colors.surfaceHighlight },
  deleteBtn: { backgroundColor: '#FEF2F2' },
  actionBtnText: { fontFamily: Fonts.caption, fontSize: FontSize.caption, color: Colors.primary },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: '#7C3AED', justifyContent: 'center', alignItems: 'center', ...Shadows.medium },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: BorderRadius.l, borderTopRightRadius: BorderRadius.l, padding: Spacing.containerPadding },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.l },
  modalTitle: { fontFamily: Fonts.heading, fontSize: FontSize.h2, color: Colors.textPrimary },
  inputGroup: { marginBottom: Spacing.m },
  label: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.textPrimary, marginBottom: Spacing.s },
  input: { height: 48, backgroundColor: Colors.surfaceHighlight, borderRadius: BorderRadius.m, paddingHorizontal: Spacing.m, fontSize: FontSize.body, fontFamily: Fonts.body, color: Colors.textPrimary },
  roleSelector: { flexDirection: 'row', gap: Spacing.s },
  roleOption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.s, paddingVertical: Spacing.m, borderRadius: BorderRadius.m, backgroundColor: Colors.surfaceHighlight },
  roleOptionActive: { backgroundColor: Colors.secondary },
  roleOptionText: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.textPrimary },
  roleOptionTextActive: { color: Colors.primaryForeground },
  submitBtn: { height: 56, backgroundColor: Colors.secondary, borderRadius: BorderRadius.pill, justifyContent: 'center', alignItems: 'center', marginTop: Spacing.m, marginBottom: Spacing.l },
  btnDisabled: { opacity: 0.7 },
  submitText: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: Colors.primaryForeground },
});
