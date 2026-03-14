import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../../src/utils/api';
import { Colors, Spacing, BorderRadius, FontSize, Fonts, Shadows } from '../../src/constants/theme';

export default function ScannerScreen() {
  const router = useRouter();
  const [customerId, setCustomerId] = useState('');
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const handleLookup = async (id?: string) => {
    const lookupId = id || customerId.trim();
    if (!lookupId) {
      Alert.alert('Error', 'Ingresa el ID del cliente');
      return;
    }
    setLoading(true);
    try {
      const c = await api.getCustomer(lookupId);
      setCustomer(c);
      setShowCamera(false);
    } catch {
      Alert.alert('No encontrado', 'No se encontró un cliente con ese ID');
    } finally {
      setLoading(false);
    }
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    setCustomerId(data);
    handleLookup(data);
  };

  const handleStartCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Permiso necesario', 'Se necesita acceso a la cámara para escanear QR');
        return;
      }
    }
    setShowCamera(true);
    setScanned(false);
  };

  const handleAddPoints = async () => {
    if (!points || !reason) {
      Alert.alert('Error', 'Completa puntos y razón');
      return;
    }
    setAdding(true);
    try {
      const result = await api.addPoints(customer.id, parseInt(points), reason);
      Alert.alert('Puntos Agregados', `${points} puntos agregados a ${customer.name}`);
      setCustomer({ ...customer, points: result.customer.points });
      setPoints('');
      setReason('');
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setAdding(false);
    }
  };

  const quickReasons = ['Café', 'Desayuno', 'Bebida Especial', 'Mini Pancakes'];

  // Camera view for scanning
  if (showCamera && !customer) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />
        <View style={styles.cameraOverlay}>
          <View style={styles.scanFrame} />
          <Text style={styles.cameraText}>Apunta al código QR del cliente</Text>
        </View>
        <TouchableOpacity
          testID="close-camera-btn"
          style={styles.closeCameraBtn}
          onPress={() => setShowCamera(false)}
        >
          <Feather name="x" size={24} color="#FFF" />
        </TouchableOpacity>
        {scanned && (
          <TouchableOpacity
            style={styles.rescanBtn}
            onPress={() => setScanned(false)}
          >
            <Text style={styles.rescanText}>Escanear de nuevo</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // Customer found view
  if (customer) {
    return (
      <View style={styles.container}>
        <View testID="scanned-customer-card" style={styles.customerCard}>
          <View style={styles.customerAvatar}>
            <Text style={styles.avatarText}>{customer.name?.charAt(0)?.toUpperCase()}</Text>
          </View>
          <Text style={styles.customerName}>{customer.name}</Text>
          <Text style={styles.customerEmail}>{customer.email}</Text>
          <View style={styles.pointsBadge}>
            <Feather name="award" size={16} color={Colors.accent} />
            <Text style={styles.pointsText}>{customer.points} puntos</Text>
          </View>
        </View>

        <View style={styles.addSection}>
          <Text style={styles.addTitle}>Agregar Puntos</Text>
          <TextInput
            testID="scanner-points-input"
            style={styles.input}
            placeholder="Puntos a agregar"
            placeholderTextColor={Colors.textSecondary}
            value={points}
            onChangeText={setPoints}
            keyboardType="numeric"
          />
          <View style={styles.quickReasons}>
            {quickReasons.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.reasonChip, reason === r && styles.reasonChipActive]}
                onPress={() => setReason(r)}
              >
                <Text style={[styles.reasonText, reason === r && styles.reasonTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            testID="scanner-add-points-btn"
            style={[styles.addButton, adding && styles.buttonDisabled]}
            onPress={handleAddPoints}
            disabled={adding}
          >
            {adding ? (
              <ActivityIndicator color={Colors.primaryForeground} />
            ) : (
              <>
                <Feather name="plus-circle" size={20} color={Colors.primaryForeground} />
                <Text style={styles.addButtonText}>Agregar Puntos</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            testID="scan-another-btn"
            style={styles.scanAnotherButton}
            onPress={() => { setCustomer(null); setCustomerId(''); setScanned(false); }}
          >
            <Feather name="refresh-cw" size={16} color={Colors.primary} />
            <Text style={styles.scanAnotherText}>Escanear Otro Cliente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Default: scan or search view
  return (
    <View style={styles.container}>
      <View style={styles.scanSection}>
        <TouchableOpacity
          testID="open-camera-btn"
          style={styles.cameraButton}
          onPress={handleStartCamera}
        >
          <Feather name="camera" size={48} color={Colors.primaryForeground} />
          <Text style={styles.cameraButtonText}>Escanear QR</Text>
          <Text style={styles.cameraButtonHint}>Toca para abrir la cámara</Text>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>o</Text>
          <View style={styles.dividerLine} />
        </View>

        <Text style={styles.manualLabel}>Buscar por ID</Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="customer-id-input"
            style={styles.idInput}
            placeholder="ID del cliente"
            placeholderTextColor={Colors.textSecondary}
            value={customerId}
            onChangeText={setCustomerId}
            autoCapitalize="none"
          />
          <TouchableOpacity testID="lookup-btn" style={styles.lookupButton} onPress={() => handleLookup()} disabled={loading}>
            {loading ? (
              <ActivityIndicator color={Colors.primaryForeground} size="small" />
            ) : (
              <Feather name="search" size={20} color={Colors.primaryForeground} />
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          testID="go-to-search-btn"
          style={styles.alternativeButton}
          onPress={() => router.push('/admin/add-points')}
        >
          <Text style={styles.alternativeText}>Buscar por nombre/email</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: Spacing.containerPadding },
  scanSection: { flex: 1, justifyContent: 'center' },
  cameraButton: {
    backgroundColor: Colors.secondary, borderRadius: BorderRadius.l,
    padding: Spacing.xl, alignItems: 'center', ...Shadows.medium,
  },
  cameraButtonText: {
    fontFamily: Fonts.bodyBold, fontSize: FontSize.h3,
    color: Colors.primaryForeground, marginTop: Spacing.m,
  },
  cameraButtonHint: {
    fontFamily: Fonts.body, fontSize: FontSize.caption,
    color: 'rgba(255,255,255,0.5)', marginTop: Spacing.xs,
  },
  dividerRow: {
    flexDirection: 'row', alignItems: 'center',
    marginVertical: Spacing.l, gap: Spacing.m,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { fontFamily: Fonts.body, fontSize: FontSize.small, color: Colors.textSecondary },
  manualLabel: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.textPrimary, marginBottom: Spacing.s },
  inputRow: { flexDirection: 'row', gap: Spacing.s },
  idInput: {
    flex: 1, height: 48, backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.m, paddingHorizontal: Spacing.m,
    fontSize: FontSize.body, fontFamily: Fonts.body, color: Colors.textPrimary,
  },
  lookupButton: {
    width: 48, height: 48, backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.m, justifyContent: 'center', alignItems: 'center',
  },
  alternativeButton: { alignItems: 'center', marginTop: Spacing.l, padding: Spacing.m },
  alternativeText: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.primary, textDecorationLine: 'underline' },
  // Camera styles
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center',
  },
  scanFrame: {
    width: 250, height: 250, borderWidth: 3, borderColor: Colors.accent,
    borderRadius: BorderRadius.m, backgroundColor: 'transparent',
  },
  cameraText: {
    fontFamily: Fonts.bodyBold, fontSize: FontSize.body,
    color: '#FFF', marginTop: Spacing.l,
    textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  closeCameraBtn: {
    position: 'absolute', top: 60, right: 20,
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center',
  },
  rescanBtn: {
    position: 'absolute', bottom: 60, alignSelf: 'center',
    backgroundColor: Colors.accent, borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.l, paddingVertical: Spacing.m,
  },
  rescanText: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: Colors.secondary },
  // Customer view
  customerCard: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.l,
    padding: Spacing.xl, alignItems: 'center', marginBottom: Spacing.l, ...Shadows.soft,
  },
  customerAvatar: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.secondary, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.m,
  },
  avatarText: { fontFamily: Fonts.heading, fontSize: FontSize.h2, color: Colors.accent },
  customerName: { fontFamily: Fonts.bodyBold, fontSize: FontSize.h3, color: Colors.textPrimary },
  customerEmail: { fontFamily: Fonts.body, fontSize: FontSize.small, color: Colors.textSecondary, marginTop: Spacing.xs },
  pointsBadge: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.s,
    backgroundColor: Colors.surfaceHighlight, borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.m, paddingVertical: Spacing.s, marginTop: Spacing.m,
  },
  pointsText: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: Colors.accent },
  addSection: { backgroundColor: Colors.surface, borderRadius: BorderRadius.l, padding: Spacing.l, ...Shadows.soft },
  addTitle: { fontFamily: Fonts.subheading, fontSize: FontSize.h3, color: Colors.textPrimary, marginBottom: Spacing.m },
  input: {
    height: 48, backgroundColor: Colors.surfaceHighlight, borderRadius: BorderRadius.m,
    paddingHorizontal: Spacing.m, fontSize: FontSize.body, fontFamily: Fonts.body,
    color: Colors.textPrimary, marginBottom: Spacing.m,
  },
  quickReasons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.s, marginBottom: Spacing.m },
  reasonChip: { backgroundColor: Colors.surfaceHighlight, borderRadius: BorderRadius.pill, paddingHorizontal: Spacing.m, paddingVertical: Spacing.s },
  reasonChipActive: { backgroundColor: Colors.secondary },
  reasonText: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.textPrimary },
  reasonTextActive: { color: Colors.primaryForeground },
  addButton: {
    height: 56, backgroundColor: Colors.success, borderRadius: BorderRadius.pill,
    justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: Spacing.s, ...Shadows.soft,
  },
  buttonDisabled: { opacity: 0.7 },
  addButtonText: { fontFamily: Fonts.bodyBold, fontSize: FontSize.body, color: Colors.primaryForeground },
  scanAnotherButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.s, marginTop: Spacing.m, padding: Spacing.m,
  },
  scanAnotherText: { fontFamily: Fonts.caption, fontSize: FontSize.small, color: Colors.primary },
});
