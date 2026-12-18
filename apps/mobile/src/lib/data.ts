import { supabase } from './supabase';
import type { CustomOrder, Measurement, Offer, Product } from './types';

export async function fetchCurrentMeasurement(userId: string): Promise<Measurement | null> {
  const { data, error } = await supabase
    .from('measurements')
    .select('*')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as Measurement | null;
}

export async function fetchOffers(): Promise<Offer[]> {
  const { data, error } = await supabase.from('my_offers').select('*');
  if (error) throw error;
  return (data ?? []) as Offer[];
}

export async function fetchCustomOrders(userId: string): Promise<CustomOrder[]> {
  const { data, error } = await supabase
    .from('custom_orders')
    .select('id, garment_type, fabric_color, notes, status, created_at')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as CustomOrder[];
}

/** Ürünler ikas'tan, sunucudaki ikas-products fonksiyonu üzerinden gelir. */
export async function fetchProducts(category?: string): Promise<Product[]> {
  const { data, error } = await supabase.functions.invoke('ikas-products', { body: { category } });
  if (error) throw error;
  return (data?.products ?? []) as Product[];
}
