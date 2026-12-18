// Mobil uygulamanın mağaza ekranı için ikas ürünlerini getirir.
// NOT: Alan adları ikas GraphQL Playground'da (https://ikas.dev/playground)
// mağazanızın anahtarıyla doğrulanmalıdır; ikas şemasında farklıysa burada düzeltin.
import { corsHeaders, json } from '../_shared/cors.ts';
import { ikasQuery } from '../_shared/ikas.ts';

const STORE_URL = Deno.env.get('STORE_PUBLIC_URL') ?? 'https://adnankiziltas.com';

type IkasProduct = {
  id: string;
  name: string;
  metaData?: { slug?: string } | null;
  variants: {
    id: string;
    prices?: { sellPrice?: number; currency?: string }[] | null;
    images?: { imageId?: string; isMain?: boolean }[] | null;
    stocks?: { stockCount?: number }[] | null;
    variantValueIds?: { variantValueId: string }[] | null;
  }[];
};

const CATEGORIES_QUERY = `query { listCategory { id name } }`;

const PRODUCTS_QUERY = `
  query Products($categoryIds: CategoryFilterInput, $pagination: PaginationInput) {
    listProduct(categoryIds: $categoryIds, pagination: $pagination) {
      data {
        id
        name
        metaData { slug }
        variants {
          id
          prices { sellPrice currency }
          images { imageId isMain }
          stocks { stockCount }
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

function imageUrl(imageId?: string) {
  return imageId ? `https://cdn.myikas.com/images/${imageId}/image_720.webp` : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { category } = await req.json().catch(() => ({}));
    const categoryId = category ? await categoryIdFor(category) : undefined;
    const data = await ikasQuery<{ listProduct: { data: IkasProduct[] } }>(PRODUCTS_QUERY, {
      categoryIds: categoryId ? { in: [categoryId] } : undefined,
      pagination: { limit: 50, page: 1 },
    });

    const products = data.listProduct.data
      .filter((p) => !/^deneme/i.test(p.name.trim()))
      .map((p) => {
        const first = p.variants[0];
        const price = first?.prices?.[0];
        const image = p.variants.flatMap((v) => v.images ?? []).find((i) => i.isMain) ?? first?.images?.[0];
        return {
          id: p.id,
          name: p.name,
          price: price?.sellPrice ?? null,
          currency: price?.currency ?? 'TRY',
          imageUrl: imageUrl(image?.imageId),
          url: p.metaData?.slug ? `${STORE_URL}/${p.metaData.slug}` : STORE_URL,
          sizes: [],
        };
      });

    return json({ products });
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
