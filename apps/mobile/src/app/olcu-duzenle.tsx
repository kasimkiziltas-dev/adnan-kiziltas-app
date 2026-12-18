import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Muted, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { fetchCurrentMeasurement } from '@/lib/data';
import { JACKET_SIZES, MEASUREMENT_FIELDS, SHIRT_SIZES, TROUSER_SIZES } from '@/lib/measurementFields';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import type { FitPreference } from '@/lib/types';

type Values = Record<string, string>;

export default function EditMeasurements() {
  const { session } = useAuth();
  const [values, setValues] = useState<Values>({});
  const [jacket, setJacket] = useState<string | null>(null);
  const [trouser, setTrouser] = useState<string | null>(null);
  const [shirt, setShirt] = useState<string | null>(null);
  const [fit, setFit] = useState<FitPreference | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetchCurrentMeasurement(session.user.id).then((m) => {
      if (!m) return;
      const v: Values = {};
      for (const f of MEASUREMENT_FIELDS) if (m[f.key] != null) v[f.key] = String(m[f.key]);
      setValues(v);
      setJacket(m.jacket_size);
      setTrouser(m.trouser_size);
      setShirt(m.shirt_size);
      setFit(m.fit_preference);
    });
  }, [session]);

  async function save() {
    if (!session) return;
    const row: Record<string, unknown> = {
      customer_id: session.user.id,
      source: 'customer',
      jacket_size: jacket,
      trouser_size: trouser,
      shirt_size: shirt,
      fit_preference: fit,
    };
    for (const f of MEASUREMENT_FIELDS) {
      const raw = values[f.key]?.replace(',', '.').trim();
      row[f.key] = raw ? Number(raw) : null;
      if (raw && Number.isNaN(Number(raw))) {
        Alert.alert('Hatalı değer', `${f.label} için yalnızca sayı girin.`);
        return;
      }
    }
    try {
      setSaving(true);
      const { error } = await supabase.from('measurements').insert(row);
      if (error) throw error;
      router.back();
    } catch (e) {
      Alert.alert('Kaydedilemedi', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const sizeRow = (label: string, options: string[], value: string | null, set: (v: string) => void) => (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.wrap}>
        {options.map((o) => <Chip key={o} label={o} selected={value === o} onPress={() => set(o)} />)}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ground }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Title>Ölçülerim</Title>
          <Muted>Bilmediğiniz alanları boş bırakabilirsiniz; mağazada tamamlarız.</Muted>

          {sizeRow('Ceket bedeni', JACKET_SIZES, jacket, setJacket)}
          {sizeRow('Pantolon bedeni', TROUSER_SIZES, trouser, setTrouser)}
          {sizeRow('Gömlek bedeni', SHIRT_SIZES, shirt, setShirt)}
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>Kalıp tercihi</Text>
            <View style={styles.wrap}>
              {(['slim', 'regular', 'rahat'] as const).map((f) => (
                <Chip key={f} label={f === 'slim' ? 'Slim' : f === 'regular' ? 'Regular' : 'Rahat'} selected={fit === f} onPress={() => setFit(f)} />
              ))}
            </View>
          </View>

          {MEASUREMENT_FIELDS.map((f) => (
            <View key={f.key} style={{ gap: 4 }}>
              <Field
                label={`${f.label}${f.unit ? ` (${f.unit})` : ''}`}
                keyboardType="decimal-pad"
                value={values[f.key] ?? ''}
                onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
              />
              {f.hint ? <Text style={styles.hint}>{f.hint}</Text> : null}
            </View>
          ))}

          <Button label="Kaydet" onPress={save} loading={saving} />
          <Button label="Vazgeç" variant="secondary" onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  label: { fontSize: 13, fontWeight: '500', color: colors.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 12, color: colors.muted },
});
