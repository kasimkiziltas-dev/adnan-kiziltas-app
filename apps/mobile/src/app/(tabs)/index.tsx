import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { fetchCurrentMeasurement, fetchOffers } from '@/lib/data';
import { colors } from '@/lib/theme';
import type { Measurement, Offer } from '@/lib/types';

export default function Home() {
  const { session, profile } = useAuth();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const [o, m] = await Promise.all([fetchOffers().catch(() => []), fetchCurrentMeasurement(session.user.id).catch(() => null)]);
    setOffers(o);
    setMeasurement(m);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const firstName = profile?.full_name?.split(' ')[0];

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <Text style={styles.brand}>adnankiziltas</Text>
        <View>
          <Muted>{firstName ? `Merhaba ${firstName} Bey,` : 'Merhaba,'}</Muted>
          <Text style={styles.h1}>Size özel seçkiler</Text>
        </View>

        {offers.length === 0 ? (
          <Card>
            <Text style={styles.cardTitle}>Henüz size özel bir teklif yok</Text>
            <Muted>Bedeninize uygun bir fırsat olduğunda burada ve bildirimlerde göreceksiniz.</Muted>
          </Card>
        ) : (
          offers.map((o) => (
            <View key={o.campaign_id} style={styles.offer}>
              <Text style={styles.offerEyebrow}>BEDENİNİZE ÖZEL</Text>
              <Text style={styles.offerTitle}>{o.title}</Text>
              <Text style={styles.offerBody}>{o.message}</Text>
              {o.coupon_code ? (
                <View style={styles.code}>
                  <Text selectable style={styles.codeText}>{o.coupon_code}</Text>
                </View>
              ) : null}
              {o.valid_until ? <Text style={styles.offerBody}>Son gün: {new Date(o.valid_until).toLocaleDateString('tr-TR')}</Text> : null}
            </View>
          ))
        )}

        <Link href="/olculer" asChild>
          <Pressable accessibilityRole="link">
            <Card style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.cardTitle}>{measurement ? 'Ölçü kartınız' : 'Ölçü kartınızı doldurun'}</Text>
                <Muted>
                  {measurement
                    ? `${measurement.source === 'tailor' ? 'Terzi tarafından doğrulandı' : 'Sizin girdiğiniz ölçüler'}${measurement.jacket_size ? ` · Ceket ${measurement.jacket_size}` : ''}`
                    : 'Özel dikim ve size özel indirimler için gerekli.'}
                </Muted>
              </View>
              <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
            </Card>
          </Pressable>
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 18 },
  brand: { fontSize: 26, fontWeight: '600', color: colors.ink },
  h1: { fontSize: 30, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  offer: { backgroundColor: colors.navy, borderRadius: 16, padding: 20, gap: 10 },
  offerEyebrow: { fontSize: 12, letterSpacing: 1.2, color: colors.sand },
  offerTitle: { fontSize: 24, fontWeight: '600', color: '#FFFFFF' },
  offerBody: { fontSize: 13, color: '#D7DCE5', lineHeight: 19 },
  code: { alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.sand, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 },
  codeText: { color: '#FFFFFF', fontWeight: '600', letterSpacing: 1, fontSize: 15 },
});
