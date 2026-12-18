import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { fetchCurrentMeasurement } from '@/lib/data';
import { MEASUREMENT_FIELDS } from '@/lib/measurementFields';
import { colors } from '@/lib/theme';
import type { Measurement } from '@/lib/types';

const FIT_LABEL = { slim: 'Slim', regular: 'Regular', rahat: 'Rahat' } as const;

export default function Measurements() {
  const { session } = useAuth();
  const [m, setM] = useState<Measurement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      fetchCurrentMeasurement(session.user.id)
        .then(setM)
        .finally(() => setLoaded(true));
    }, [session]),
  );

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h1}>Ölçü kartım</Text>

        {loaded && !m ? (
          <Card style={{ gap: 8 }}>
            <Text style={styles.h2}>Henüz ölçünüz yok</Text>
            <Muted>Ölçülerinizi kendiniz girebilir ya da mağazada terzimize aldırabilirsiniz. Terzinin aldığı ölçü önceliklidir.</Muted>
          </Card>
        ) : null}

        {m ? (
          <>
            <View style={[styles.badge, m.source !== 'tailor' && { backgroundColor: '#EEF1F6' }]}>
              <Text style={[styles.badgeText, m.source !== 'tailor' && { color: colors.navy }]}>
                {m.source === 'tailor' ? '✓ Terzi tarafından doğrulandı' : 'Sizin girdiğiniz ölçüler'} · {new Date(m.created_at).toLocaleDateString('tr-TR')}
              </Text>
            </View>

            <View style={styles.sizes}>
              {[
                ['Ceket', m.jacket_size],
                ['Pantolon', m.trouser_size],
                ['Gömlek', m.shirt_size],
              ].map(([label, value]) => (
                <View key={label} style={styles.sizeTile}>
                  <Text style={styles.sizeLabel}>{label}</Text>
                  <Text style={styles.sizeValue}>{value ?? '–'}</Text>
                </View>
              ))}
            </View>

            <Card style={{ paddingVertical: 4 }}>
              {MEASUREMENT_FIELDS.map((f, i) => (
                <View key={f.key} style={[styles.row, i === MEASUREMENT_FIELDS.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={styles.rowLabel}>{f.label}</Text>
                  <Text style={styles.rowValue}>{m[f.key] != null ? `${m[f.key]}${f.unit ? ` ${f.unit}` : ''}` : '–'}</Text>
                </View>
              ))}
              <View style={[styles.row, { borderBottomWidth: 0 }]}>
                <Text style={styles.rowLabel}>Kalıp tercihi</Text>
                <Text style={styles.rowValue}>{m.fit_preference ? FIT_LABEL[m.fit_preference] : '–'}</Text>
              </View>
            </Card>
          </>
        ) : null}

        <Link href="/olcu-duzenle" asChild>
          <Button label={m ? 'Ölçülerimi güncelle' : 'Ölçülerimi gir'} onPress={() => {}} />
        </Link>
        <Muted>Mağazada ölçü almak için profilinizden bize ulaşabilirsiniz.</Muted>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14 },
  h1: { fontSize: 30, fontWeight: '600', color: colors.ink },
  h2: { fontSize: 15, fontWeight: '600', color: colors.ink },
  badge: { backgroundColor: colors.successBg, borderRadius: 10, padding: 12 },
  badgeText: { color: colors.success, fontSize: 13, fontWeight: '500' },
  sizes: { flexDirection: 'row', gap: 8 },
  sizeTile: { flex: 1, backgroundColor: colors.navy, borderRadius: 12, padding: 12 },
  sizeLabel: { color: '#D7DCE5', fontSize: 12 },
  sizeValue: { color: '#FFFFFF', fontSize: 28, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowValue: { color: colors.ink, fontSize: 14, fontWeight: '600' },
});
