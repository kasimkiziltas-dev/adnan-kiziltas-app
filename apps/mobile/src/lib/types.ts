export type FitPreference = 'slim' | 'regular' | 'rahat';

export type Measurement = {
  id: string;
  customer_id: string;
  height_cm: number | null;
  weight_kg: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  shoulder_cm: number | null;
  sleeve_cm: number | null;
  neck_cm: number | null;
  inseam_cm: number | null;
  shoe_size: number | null;
  jacket_size: string | null;
  trouser_size: string | null;
  shirt_size: string | null;
  fit_preference: FitPreference | null;
  source: 'customer' | 'tailor';
  created_at: string;
};

export type ConsentKind =
  | 'aydinlatma'
  | 'acik_riza_olcu'
  | 'ticari_ileti_push'
  | 'ticari_ileti_sms'
  | 'ticari_ileti_email'
  | 'ticari_ileti_arama';

export type CustomOrder = {
  id: string;
  garment_type: 'takim_elbise' | 'ceket' | 'pantolon' | 'gomlek' | 'yelek' | 'diger';
  fabric_color: string | null;
  notes: string | null;
  status: 'alindi' | 'kesimde' | 'prova' | 'hazir' | 'teslim' | 'iptal';
  created_at: string;
};

export type Offer = {
  campaign_id: string;
  coupon_code: string | null;
  title: string;
  message: string;
  discount_percent: number | null;
  valid_until: string | null;
};

export type Product = {
  id: string;
  name: string;
  price: number | null;
  /** İndirimdeyse üstü çizili eski fiyat */
  listPrice?: number | null;
  currency: string;
  imageUrl: string | null;
  url: string | null;
  sizes: { name: string; inStock: boolean }[];
};
