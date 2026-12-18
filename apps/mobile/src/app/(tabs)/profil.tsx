import { Link } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Muted } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

function Row({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={[styles.rowText, danger && { color: colors.danger }]}>{label}</Text>
      <Text style={{ color: colors.muted }}>›</Text>
    </Pressable>
  );
}

export default function Profile() {
  const { profile, session, signOut } = useAuth();

  function confirmDelete() {
    Alert.alert(
      'Hesabınız silinsin mi?',
      'Profiliniz, ölçüleriniz ve talepleriniz silinir. Yasal olarak saklamamız gereken onay kayıtları dışında bilgileriniz kalmaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Hesabı sil',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.functions.invoke('delete-account');
            if (error) Alert.alert('Silinemedi', error.message);
            else await signOut();
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.h1}>Profil</Text>
        <Card style={{ gap: 4 }}>
          <Text style={styles.name}>{profile?.full_name ?? 'İsimsiz müşteri'}</Text>
          <Muted>{[profile?.email ?? session?.user.email, profile?.phone ?? session?.user.phone].filter(Boolean).join(' · ')}</Muted>
          {profile?.instagram_handle ? <Muted>@{profile.instagram_handle}</Muted> : null}
        </Card>
        <Card style={{ paddingVertical: 0 }}>
          <Link href="/izinler" asChild>
            <Row label="İzinler ve KVKK" onPress={() => {}} />
          </Link>
          <Row label="Mağazayı ara" onPress={() => Linking.openURL('tel:+900000000000')} />
          <Row label="Web sitesi" onPress={() => Linking.openURL('https://adnankiziltas.com/')} />
          <View style={{ borderBottomWidth: 0 }}>
            <Row label="Çıkış yap" onPress={signOut} />
          </View>
        </Card>
        <Card style={{ paddingVertical: 0 }}>
          <Row label="Hesabımı sil" onPress={confirmDelete} danger />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14 },
  h1: { fontSize: 30, fontWeight: '600', color: colors.ink },
  name: { fontSize: 17, fontWeight: '600', color: colors.ink },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  rowText: { fontSize: 15, color: colors.ink },
});
