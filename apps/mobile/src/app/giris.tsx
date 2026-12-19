import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Muted, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, '').replace(/^0/, '').replace(/^90/, '');
  return `+90${digits}`;
}

export default function SignIn() {
  const { signInWithApple, signInWithGoogle, sendPhoneCode, verifyPhoneCode, signInWithEmail } = useAuth();
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    try {
      setBusy(key);
      await fn();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!message.includes('canceled')) Alert.alert('Giriş yapılamadı', message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>adnankiziltas</Text>
          <View style={{ gap: 6 }}>
            <Title>Hesabınızı oluşturun</Title>
            <Muted>Adınız ve e-postanız hesabınızdan otomatik gelir.</Muted>
          </View>

          {Platform.OS === 'ios' ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={10}
              style={{ height: 50 }}
              onPress={() => run('apple', signInWithApple)}
            />
          ) : null}
          <Button label="Google ile devam et" variant="secondary" loading={busy === 'google'} onPress={() => run('google', signInWithGoogle)} />

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.or}>veya telefonla</Text>
            <View style={styles.line} />
          </View>

          <Field
            label="Cep telefonu"
            placeholder="5XX XXX XX XX"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            value={phone}
            onChangeText={setPhone}
          />
          {codeSent ? (
            <Field
              label="SMS ile gelen kod"
              placeholder="6 haneli kod"
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              value={code}
              onChangeText={setCode}
            />
          ) : null}
          {codeSent ? (
            <Button
              label="Doğrula ve devam et"
              loading={busy === 'verify'}
              disabled={code.length < 6}
              onPress={() => run('verify', () => verifyPhoneCode(normalizePhone(phone), code))}
            />
          ) : (
            <Button
              label="SMS kodu gönder"
              loading={busy === 'sms'}
              disabled={phone.replace(/\D/g, '').length < 10}
              onPress={() =>
                run('sms', async () => {
                  await sendPhoneCode(normalizePhone(phone));
                  setCodeSent(true);
                })
              }
            />
          )}

          <Pressable onPress={() => setShowEmail((v) => !v)} hitSlop={8} style={{ alignSelf: 'center', marginTop: 8 }}>
            <Text style={styles.link}>{showEmail ? 'Kapat' : 'E-posta ve şifreyle giriş'}</Text>
          </Pressable>
          {showEmail ? (
            <View style={{ gap: 12 }}>
              <Field label="E-posta" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} />
              <Field label="Şifre" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} />
              <Button
                label="Giriş yap"
                variant="secondary"
                loading={busy === 'email'}
                disabled={!email.includes('@') || password.length < 6}
                onPress={() => run('email', () => signInWithEmail(email, password))}
              />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  content: { padding: 20, gap: 16 },
  brand: { fontSize: 24, fontWeight: '600', color: colors.ink, marginTop: 8 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  line: { flex: 1, height: 1, backgroundColor: colors.line },
  or: { fontSize: 12, color: colors.muted },
  link: { fontSize: 13, color: colors.muted, textDecorationLine: 'underline' },
});
