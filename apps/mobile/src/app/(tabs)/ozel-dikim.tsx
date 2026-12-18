import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { fetchCurrentMeasurement, fetchCustomOrders } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import type { CustomOrder, Measurement } from '@/lib/types';

const GARMENTS: { key: CustomOrder['garment_type']; label: string }[] = [
  { key: 'takim_elbise', label: 'Takım elbise' },
  { key: 'ceket', label: 'Ceket' },
  { key: 'pantolon', label: 'Pantolon' },
  { key: 'gomlek', label: 'Gömlek' },
];

const FABRICS = [
  { key: 'lacivert', label: 'Lacivert', color: '#1F2A44' },
  { key: 'antrasit', label: 'Antrasit', color: '#3A3C40' },
  { key: 'gri', label: 'Gri', color: '#8D8F93' },
  { key: 'kahverengi', label: 'Kahverengi', color: '#5A4332' },
  { key: 'siyah', label: 'Siyah', color: '#121212' },
];

const STEPS: CustomOrder['status'][] = ['alindi', 'kesimde', 'prova', 'hazir'];
const STEP_LABEL: Record<CustomOrder['status'], string> = {
  alindi: 'Alındı', kesimde: 'Kesimde', prova: 'Prova', hazir: 'Hazır', teslim: 'Teslim edildi', iptal: 'İptal',
};

export default function CustomTailoring() {
  const { session } = useAuth();
  const [garment, setGarment] = useState<CustomOrder['garment_type']>('takim_elbise');
  const [fabric, setFabric] = useState('lacivert');
  const [notes, setNotes] = useState('');
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [orders, setOrders] = useState<CustomOrder[]>([]);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const [m, o] = await Promise.all([fetchCurrentMeasurement(session.user.id), fetchCustomOrders(session.user.id)]);
    setMeasurement(m);
    setOrders(o);
  }, [session]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function submit() {
    if (!session) return;
    try {
      setSending(true);
      const { error } = await supabase.from('custom_orders').insert({
        customer_id: session.user.id,
        garment_type: garment,
        fabric_color: fabric,
        notes: notes.trim() || null,
      });
      if (error) throw error;
      setNotes('');
      await load();
      Alert.alert('Talebiniz alındı', 'Ölçüleriniz talebe eklendi. Sizinle prova için iletişime geçeceğiz.');
    } catch (e) {
      Alert.alert('Gönderilemedi', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.h1}>Özel dikim</Text>

        <Text style={styles.label}>Ne diktirmek istersiniz?</Text>
        <View style={styles.grid}>
          {GARMENTS.map((g) => (
            <Pressable
              key={g.key}
              accessibilityRole="button"
              accessibilityState={{ selected: garment === g.key }}
              onPress={() => setGarment(g.key)}
              style={[styles.option, garment === g.key && styles.optionOn]}
            >
              <Text style={[styles.optionText, garment === g.key && { color: colors.navy, fontWeight: '600' }]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Kumaş rengi</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {FABRICS.map((f) => (
            <Pressable
              key={f.key}
              accessibilityRole="button"
              accessibilityLabel={f.label}
              accessibilityState={{ selected: fabric === f.key }}
              onPress={() => setFabric(f.key)}
              style={[styles.swatch, { backgroundColor: f.color }, fabric === f.key && styles.swatchOn]}
            />
          ))}
        </View>
        <Muted>Kumaşı mağazada provada birlikte seçebiliriz.</Muted>

        <Card style={{ gap: 4 }}>
          <Text style={styles.h2}>{measurement ? '✓ Ölçüleriniz otomatik eklenecek' : 'Ölçü kartınız boş'}</Text>
          <Muted>
            {measurement
              ? [measurement.jacket_size && `Ceket ${measurement.jacket_size}`, measurement.trouser_size && `Pantolon ${measurement.trouser_size}`, measurement.fit_preference]
                  .filter(Boolean)
                  .join(' · ') + '. Terzimiz tekrar ölçü almadan işe başlayabilir.'
              : 'Talebinizi yine de gönderebilirsiniz; ölçünüzü mağazada alırız.'}
          </Muted>
        </Card>

        <Text style={styles.label}>Notunuz</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Örn. düğün için, ceket astarı bordo olsun"
          placeholderTextColor="#8A8D94"
          multiline
          style={styles.textarea}
        />

        <Button label="Talebi gönder" onPress={submit} loading={sending} />

        {orders.length > 0 ? <Text style={[styles.label, { marginTop: 8 }]}>Taleplerim</Text> : null}
        {orders.map((o) => {
          const idx = STEPS.indexOf(o.status);
          return (
            <Card key={o.id} style={{ gap: 8 }}>
              <Text style={styles.h2}>{GARMENTS.find((g) => g.key === o.garment_type)?.label ?? 'Talep'} · {STEP_LABEL[o.status]}</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {STEPS.map((s, i) => (
                  <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: idx >= i || o.status === 'teslim' ? colors.navy : '#D5D0C5' }} />
                ))}
              </View>
              <Muted>{new Date(o.created_at).toLocaleDateString('tr-TR')}</Muted>
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  h1: { fontSize: 30, fontWeight: '600', color: colors.ink, marginBottom: 4 },
  h2: { fontSize: 15, fontWeight: '600', color: colors.ink },
  label: { fontSize: 13, fontWeight: '500', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { width: '48.5%', minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#D5D0C5', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  optionOn: { borderWidth: 2, borderColor: colors.navy },
  optionText: { fontSize: 14, color: colors.ink },
  swatch: { width: 44, height: 44, borderRadius: 22 },
  swatchOn: { borderWidth: 3, borderColor: colors.ground, outlineWidth: 2, outlineColor: colors.navy, outlineStyle: 'solid' },
  textarea: { minHeight: 80, borderRadius: 10, borderWidth: 1, borderColor: '#D5D0C5', backgroundColor: colors.surface, padding: 12, fontSize: 14, color: colors.ink, textAlignVertical: 'top' },
});
