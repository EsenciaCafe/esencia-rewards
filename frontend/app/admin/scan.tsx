import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../../src/utils/api';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  Fonts,
  Shadows,
} from '../../src/constants/theme';

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);

  const [customer, setCustomer] = useState<any>(null);
  const [pendingRedemptions, setPendingRedemptions] = useState<any[]>([]);

  const [points, setPoints] = useState('1');
  const [reason, setReason] = useState('Compra en caja');

  const loadCustomerData = async (userId: string) => {
    setLoading(true);
    try {
      const customerData = await api.getCustomer(userId);
      const redemptions = await api.getCustomerPendingRedemptions(userId);

      setCustomer(customerData);
      setPendingRedemptions(redemptions);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudo cargar el cliente');
      setCustomer(null);
      setPendingRedemptions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    await loadCustomerData(data);
  };

  const resetScan = () => {
    setScanned(false);
    setCustomer(null);
    setPendingRedemptions([]);
    setPoints('1');
    setReason('Compra en caja');
  };

  const handleAddPoints = async () => {
    if (!customer) return;

    const pointsNum = parseInt(points, 10);
    if (isNaN(pointsNum) || pointsNum <= 0) {
      Alert.alert('Error', 'Introduce una cantidad válida de puntos');
      return;
    }

    if (!reason.trim()) {
      Alert.alert('Error', 'Escribe una razón');
      return;
    }

    setLoading(true);
    try {
      const result = await api.addPoints(customer.id, pointsNum, reason.trim());
      setCustomer(result.customer);
      Alert.alert('Éxito', `Se agregaron ${pointsNum} puntos a ${result.customer.name}`);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudieron agregar puntos');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdd = async (amount: number, quickReason: string) => {
    if (!customer) return;

    setLoading(true);
    try {
      const result = await api.addPoints(customer.id, amount, quickReason);
      setCustomer(result.customer);
      Alert.alert('Éxito', `Se agregaron ${amount} puntos a ${result.customer.name}`);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudieron agregar puntos');
    } finally {
      setLoading(false);
    }
  };

  const handleValidate = async (redemptionId: string) => {
    setLoading(true);
    try {
      await api.validateRedemption(redemptionId);
      const redemptions = await api.getCustomerPendingRedemptions(customer.id);
      setPendingRedemptions(redemptions);
      Alert.alert('Validado', 'Canje validado correctamente');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'No se pudo validar el canje');
    } finally {
      setLoading(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Feather name="camera-off" size={44} color={Colors.textSecondary} />
        <Text style={styles.permissionTitle}>Necesitamos acceso a la cámara</Text>
        <Text style={styles.permissionText}>
          Para escanear el QR del cliente desde caja.
        </Text>
        <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
          <Text style={styles.primaryButtonText}>Dar permiso</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Escanear Cliente</Text>
      <Text style={styles.subtitle}>
        Escanea el QR del cliente para ver sus datos y gestionar puntos o canjes.
      </Text>

      {!customer && (
        <View style={styles.scannerCard}>
          {Platform.OS === 'web' ? (
            <>
              <Text style={styles.webHelperTitle}>Escáner en navegador</Text>
              <Text style={styles.webHelperText}>
                Si la cámara da problemas en web, prueba desde el móvil o Expo Go.
              </Text>
            </>
          ) : null}

          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
          />

          <Text style={styles.scanHint}>
            Coloca el QR del cliente dentro del recuadro
          </Text>
        </View>
      )}

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={Colors.primary} />
          <Text style={styles.loadingText}>Cargando datos...</Text>
        </View>
      )}

      {customer && (
        <>
          <View style={styles.customerCard}>
            <View style={styles.customerHeader}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {customer.name?.charAt(0)?.toUpperCase() || 'C'}
                </Text>
              </View>

              <View style={styles.customerInfo}>
                <Text style={styles.customerName}>{customer.name}</Text>
                <Text style={styles.customerEmail}>{customer.email}</Text>
              </View>

              <TouchableOpacity onPress={resetScan}>
                <Feather name="refresh-cw" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.pointsBadge}>
              <Feather name="award" size={18} color={Colors.accent} />
              <Text style={styles.pointsText}>{customer.points} puntos</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Canjes pendientes</Text>

            {pendingRedemptions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Este cliente no tiene canjes pendientes</Text>
              </View>
            ) : (
              pendingRedemptions.map((r) => (
                <View key={r.id} style={styles.redemptionCard}>
                  <View style={styles.redemptionTop}>
                    <View>
                      <Text style={styles.redemptionTitle}>{r.promotion_title}</Text>
                      <Text style={styles.redemptionCode}>Código: {r.code}</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.validateButton}
                      onPress={() => handleValidate(r.id)}
                      disabled={loading}
                    >
                      <Feather name="check" size={16} color={Colors.primaryForeground} />
                      <Text style={styles.validateText}>Validar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Agregar puntos</Text>

            <View style={styles.quickActions}>
              <TouchableOpacity
                style={styles.quickButton}
                onPress={() => handleQuickAdd(1, 'Compra en caja')}
                disabled={loading}
              >
                <Text style={styles.quickButtonText}>+1</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickButton}
                onPress={() => handleQuickAdd(2, 'Desayuno')}
                disabled={loading}
              >
                <Text style={styles.quickButtonText}>+2</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickButton}
                onPress={() => handleQuickAdd(3, 'Combo / pedido especial')}
                disabled={loading}
              >
                <Text style={styles.quickButtonText}>+3</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Puntos</Text>
            <TextInput
              style={styles.input}
              value={points}
              onChangeText={setPoints}
              keyboardType="numeric"
              placeholder="Cantidad"
              placeholderTextColor={Colors.textSecondary}
            />

            <Text style={styles.inputLabel}>Razón</Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Ej: Compra en caja"
              placeholderTextColor={Colors.textSecondary}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleAddPoints}
              disabled={loading}
            >
              <Feather name="plus-circle" size={18} color={Colors.primaryForeground} />
              <Text style={styles.primaryButtonText}>Agregar puntos</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.containerPadding,
    paddingBottom: Spacing.xxl,
  },
  centered: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.containerPadding,
  },
  title: {
    fontFamily: Fonts.heading,
    fontSize: FontSize.h1,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: FontSize.body,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    marginBottom: Spacing.l,
  },
  scannerCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.l,
    padding: Spacing.m,
    ...Shadows.soft,
  },
  camera: {
    width: '100%',
    height: 320,
    borderRadius: BorderRadius.m,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  scanHint: {
    marginTop: Spacing.m,
    textAlign: 'center',
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
  },
  webHelperTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.body,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  webHelperText: {
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
    marginBottom: Spacing.m,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.s,
    marginTop: Spacing.m,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.m,
    padding: Spacing.m,
  },
  loadingText: {
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
  },
  customerCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.l,
    padding: Spacing.l,
    marginTop: Spacing.l,
    ...Shadows.soft,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.m,
  },
  avatarText: {
    fontFamily: Fonts.heading,
    fontSize: FontSize.h2,
    color: Colors.accent,
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.h3,
    color: Colors.textPrimary,
  },
  customerEmail: {
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  pointsBadge: {
    marginTop: Spacing.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.s,
    backgroundColor: Colors.surfaceHighlight,
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.m,
    paddingVertical: Spacing.s,
  },
  pointsText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.body,
    color: Colors.accent,
  },
  section: {
    marginTop: Spacing.l,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.l,
    padding: Spacing.l,
    ...Shadows.soft,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.h3,
    color: Colors.textPrimary,
    marginBottom: Spacing.m,
  },
  emptyCard: {
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.m,
    padding: Spacing.m,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
  },
  redemptionCard: {
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.m,
    padding: Spacing.m,
    marginBottom: Spacing.s,
  },
  redemptionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.s,
  },
  redemptionTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.body,
    color: Colors.textPrimary,
  },
  redemptionCode: {
    fontFamily: Fonts.body,
    fontSize: FontSize.small,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  validateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.success,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.m,
    paddingVertical: Spacing.s,
  },
  validateText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.small,
    color: Colors.primaryForeground,
  },
  quickActions: {
    flexDirection: 'row',
    gap: Spacing.s,
    marginBottom: Spacing.m,
  },
  quickButton: {
    flex: 1,
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.m,
    paddingVertical: Spacing.m,
    alignItems: 'center',
  },
  quickButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.body,
    color: Colors.primaryForeground,
  },
  inputLabel: {
    fontFamily: Fonts.caption,
    fontSize: FontSize.small,
    color: Colors.textPrimary,
    marginBottom: Spacing.s,
    marginTop: Spacing.s,
  },
  input: {
    height: 48,
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.m,
    paddingHorizontal: Spacing.m,
    fontSize: FontSize.body,
    fontFamily: Fonts.body,
    color: Colors.textPrimary,
  },
  primaryButton: {
    marginTop: Spacing.l,
    height: 52,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.s,
  },
  primaryButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: FontSize.body,
    color: Colors.primaryForeground,
  },
});