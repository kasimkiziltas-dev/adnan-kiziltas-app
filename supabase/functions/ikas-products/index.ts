// Mobil uygulamanın mağaza ekranı için ikas ürünlerini getirir.
// Alan adları 18 Aralık 2026'da mağazanın ikas şemasından doğrulandı.
import { corsHeaders, json } from '../_shared/cors.ts';
import { ikasQuery } from '../_shared/ikas.ts';

const STORE_URL = Deno.env.get('STORE_PUBLIC_URL') ?? 'https://adnankiziltas.com';
// Ürün görselleri ikas CDN'inde mağaza kimliği altında durur (gizli bilgi değildir).
const MERCHANT_ID = Deno.env.get('IKAS_MERCHANT_ID') ?? '2d10ffc8-c7a7-4ee3-9fa4-06a8cb44f458';

type IkasVariant = {
  id: string;
  isActive: boolean;
  prices: { sellPrice: number; discountPrice?: number | null; currency?: string | null }[];
  images?: { imageId?: string | null; isMain: boolean; order: number }[] | null;
  stocks?: { stockCount: number }[] | null;
  variantValues?: { variantTypeName: string; variantValueName: string }[] | null;
};

type IkasProduct = {
  id: string;
  name: string;
  deleted: boolean;
  categories?: { id: string; name: string }[] | null;
  metaData?: { slug: string } | null;
  salesChannels?: { status: 'VISIBLE' | 'HIDDEN' | 'PASSIVE' }[] | null;
  variants: IkasVariant[];
};

const CATEGORIES_QUERY = `query listCategory { listCategory { id name } }`;

const PRODUCTS_QUERY = `
  query listProduct($categoryIds: CategoryFilterInput, $pagination: PaginationInput) {
    listProduct(categoryIds: $categoryIds, pagination: $pagination) {
      data {
        id
        name
        deleted
        categories { id name }
        metaData { slug }
        salesChannels { status }
        variants {
          id
          isActive
          prices { sellPrice discountPrice currency }
          images { imageId isMain order }
          stocks { stockCount }
          variantValues { variantTypeName variantValueName }
        }
      }
    }
  }`;

let categoryCache: { at: number; byName: Map<string, string> } | null = null;

async function categoryIdFor(name: string) {
  if (!categoryCache || Date.now() - categoryCache.at > 10 * 60_000) {
    const data = await ikasQuery<{ listCategory: { id: string; name: string }[] }>(CATEGORIES_QUERY);
    categoryCache = { at: Date.now(), byName: new Map(data.listCategory.map((c) => [c.name.toLocaleLowerCase('tr'), c.id])) };
  }
  return categoryCache.byName.get(name.toLocaleLowerCase('tr'));
}

function imageUrl(imageId?: string | null) {
  return imageId ? `https://cdn.myikas.com/images/${MERCHANT_ID}/${imageId}/image_720.webp` : null;
}

const isTestProduct = (p: IkasProduct) =>
  /^deneme/i.test(p.name.trim()) || (p.categories ?? []).some((c) => /^deneme$/i.test(c.name.trim()));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { category } = await req.json().catch(() => ({}));
    const categoryId = category ? await categoryIdFor(category) : undefined;
    if (category && !categoryId) return json({ products: [] });

    const data = await ikasQuery<{ listProduct: { data: IkasProduct[] } }>(PRODUCTS_QUERY, {
      categoryIds: categoryId ? { in: [categoryId] } : undefined,
      pagination: { limit: 100, page: 1 },
    });

    const products = data.listProduct.data
      .filter((p) => !p.deleted && !isTestProduct(p))
      .filter((p) => (p.salesChannels ?? []).some((s) => s.status === 'VISIBLE'))
      .map((p) => {
        const variants = p.variants.filter((v) => v.isActive);
        const price = variants[0]?.prices?.[0];
        const images = variants.flatMap((v) => v.images ?? []).sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.order - b.order);
        const sizes = variants
          .map((v) => ({
            name: (v.variantValues ?? []).map((x) => x.variantValueName).join(' / '),
            inStock: (v.stocks ?? []).reduce((n, s) => n + s.stockCount, 0) > 0,
          }))
          .filter((s) => s.name);
        return {
          id: p.id,
          name: p.name,
          price: price ? (price.discountPrice ?? price.sellPrice) : null,
          listPrice: price?.discountPrice ? price.sellPrice : null,
          currency: price?.currency ?? 'TL',
          imageUrl: imageUrl(images[0]?.imageId),
          url: p.metaData?.slug ? `${STORE_URL}/${p.metaData.slug}` : STORE_URL,
          sizes,
        };
      });

    return json({ products });
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
