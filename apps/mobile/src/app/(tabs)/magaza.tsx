import { Image } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, Muted } from '@/components/ui';
import { fetchProducts } from '@/lib/data';
import { colors } from '@/lib/theme';
import type { Product } from '@/lib/types';

const CATEGORIES = ['Takım Elbise', 'Üst Giyim', 'Alt Giyim', 'Ayakkabı', 'Aksesuar'];

export default function Store() {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProducts(null);
    setError(null);
    fetchProducts(category)
      .then(setProducts)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [category]);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 12 }}>
        <Text style={styles.h1}>Mağaza</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>
      {error ? (
        <View style={{ padding: 20 }}><Muted>Ürünler yüklenemedi: {error}</Muted></View>
      ) : !products ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.navy} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 20, gap: 16 }}
          ListEmptyComponent={<Muted>Bu kategoride ürün yok.</Muted>}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="link"
              style={{ flex: 1, gap: 6 }}
              onPress={() => item.url && WebBrowser.openBrowserAsync(item.url)}
            >
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.image} accessibilityLabel={item.name} />
              ) : (
                <View style={styles.image} />
              )}
              <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
              {item.price != null ? (
                <Text style={styles.price}>{item.price.toLocaleString('tr-TR')} {item.currency}</Text>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 30, fontWeight: '600', color: colors.ink },
  image: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: '#E4E1D9' },
  name: { fontSize: 14, fontWeight: '500', color: colors.ink },
  price: { fontSize: 13, color: colors.muted },
});
