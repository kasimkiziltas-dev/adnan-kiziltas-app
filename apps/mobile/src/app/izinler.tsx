import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Checkbox, Muted, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { CONSENT_LABELS, recordConsents } from '@/lib/consents';
import { registerForPush } from '@/lib/notifications';
import { colors } from '@/lib/theme';
import type { ConsentKind } from '@/lib/types';

const EDITABLE: ConsentKind[] = ['acik_riza_olcu', 'ticari_ileti_push', 'ticari_ileti_sms', 'ticari_ileti_email', 'ticari_ileti_arama'];

export default function Permissions() {
  const { session, consents, refresh } = useAuth();
  const [draft, setDraft] = useState<Partial<Record<ConsentKind, boolean>>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => setDraft(consents), [consents]);

  async function save() {
    if (!session) return;
    const changed: Partial<Record<ConsentKind, boolean>> = {};
    for (const k of EDITABLE) if (Boolean(draft[k]) !== Boolean(consents[k])) changed[k] = Boolean(draft[k]);
    try {
      setSaving(true);
      await recordConsents(session.user.id, changed);
      if (changed.ticari_ileti_push) await registerForPush(session.user.id).catch(() => null);
      await refresh();
      router.back();
    } catch (e) {
      Alert.alert('Kaydedilemedi', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ground }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>İzinler</Title>
        <Muted>Her değişiklik tarih ve saatiyle kaydedilir. SMS, e-posta ve arama izinleri İleti Yönetim Sistemi'ne (İYS) bildirilir.</Muted>
        <Card style={{ gap: 6 }}>
          {EDITABLE.map((k) => (
            <Checkbox key={k} checked={Boolean(draft[k])} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))}>
              <Text style={styles.text}>{CONSENT_LABELS[k]}</Text>
            </Checkbox>
          ))}
        </Card>
        <Button label="Kaydet" onPress={save} loading={saving} />
        <Button label="Vazgeç" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14 },
  text: { fontSize: 15, color: colors.ink, lineHeight: 21 },
});
