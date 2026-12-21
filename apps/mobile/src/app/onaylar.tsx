import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Checkbox, Field, Muted, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { recordConsents } from '@/lib/consents';
import { registerForPush } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export default function Consents() {
  const { session, profile, refresh } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [instagram, setInstagram] = useState(profile?.instagram_handle ?? '');
  const [aydinlatma, setAydinlatma] = useState(false);
  const [acikRiza, setAcikRiza] = useState(true);
  const [push, setPush] = useState(true);
  const [sms, setSms] = useState(false);
  const [email, setEmail] = useState(false);
  const [arama, setArama] = useState(false);
  const [saving, setSaving] = useState(false);

  // Profil ekran açıldıktan sonra yüklenirse, boş alanları doldur
  useEffect(() => {
    if (profile?.full_name) setFullName((v) => v || profile.full_name || '');
    if (profile?.instagram_handle) setInstagram((v) => v || profile.instagram_handle || '');
  }, [profile]);

  async function save() {
    if (!session) return;
    try {
      setSaving(true);
      await supabase
        .from('profiles')
        .update({
          // Boş bırakılırsa Google/Apple'dan gelen ad silinmesin
          ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
          instagram_handle: instagram.replace('@', '').trim() || null,
        })
        .eq('id', session.user.id);
      await recordConsents(session.user.id, {
        aydinlatma,
        acik_riza_olcu: acikRiza,
        ticari_ileti_push: push,
        ticari_ileti_sms: sms,
        ticari_ileti_email: email,
        ticari_ileti_arama: arama,
      });
      if (push) await registerForPush(session.user.id).catch(() => null);
      await refresh();
    } catch (e) {
      Alert.alert('Kaydedilemedi', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ground }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: 6 }}>
          <Title>Hoş geldiniz</Title>
          <Muted>Birkaç bilgi ve izninizle hesabınız hazır.</Muted>
        </View>

        <Field label="Ad soyad" value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" />
        <Field label="Instagram kullanıcı adı (isteğe bağlı)" value={instagram} onChangeText={setInstagram} autoCapitalize="none" placeholder="@kullaniciadi" />

        <Card style={{ gap: 10 }}>
          <Text style={styles.h2}>İzinleriniz</Text>
          <Checkbox checked={aydinlatma} onChange={setAydinlatma}>
            <Text style={styles.text}>
              <Text style={styles.link}>Aydınlatma Metni</Text>'ni okudum. <Text style={{ color: colors.muted }}>(Zorunlu)</Text>
            </Text>
          </Checkbox>
          <Checkbox checked={acikRiza} onChange={setAcikRiza}>
            <Text style={styles.text}>Ölçü ve profil bilgilerimin bana özel dikim ve beden önerisi için işlenmesine açık rıza veriyorum.</Text>
          </Checkbox>
          <View style={styles.sep} />
          <Text style={styles.text}>Bana kampanya ve özel indirim mesajı gönderebilirsiniz:</Text>
          <Checkbox checked={push} onChange={setPush}><Text style={styles.text}>Uygulama bildirimi</Text></Checkbox>
          <Checkbox checked={sms} onChange={setSms}><Text style={styles.text}>SMS</Text></Checkbox>
          <Checkbox checked={email} onChange={setEmail}><Text style={styles.text}>E-posta</Text></Checkbox>
          <Checkbox checked={arama} onChange={setArama}><Text style={styles.text}>Telefonla arama</Text></Checkbox>
        </Card>

        <Text style={styles.note}>Onaylarınız tarih ve saatiyle kaydedilir. İstediğiniz zaman Profil › İzinler'den değiştirebilirsiniz.</Text>
        <Button label="Devam et" onPress={save} loading={saving} disabled={!aydinlatma} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  h2: { fontSize: 15, fontWeight: '600', color: colors.ink },
  text: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  link: { color: colors.navy, textDecorationLine: 'underline' },
  sep: { height: 1, backgroundColor: colors.lineSoft, marginVertical: 2 },
  note: { fontSize: 12, color: colors.muted, lineHeight: 18 },
});
