import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { colors } from '@/lib/theme';

// Basit simgeler; ileride @expo/vector-icons veya expo-symbols ile değiştirilebilir.
const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Ana sayfa', tabBarIcon: icon('⌂') }} />
      <Tabs.Screen name="magaza" options={{ title: 'Mağaza', tabBarIcon: icon('▢') }} />
      <Tabs.Screen name="olculer" options={{ title: 'Ölçülerim', tabBarIcon: icon('⟂') }} />
      <Tabs.Screen name="ozel-dikim" options={{ title: 'Özel dikim', tabBarIcon: icon('✂') }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: icon('○') }} />
    </Tabs>
  );
}
