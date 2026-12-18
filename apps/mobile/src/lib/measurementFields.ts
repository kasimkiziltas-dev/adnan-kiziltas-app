import type { Measurement } from './types';

type NumericKey = 'height_cm' | 'weight_kg' | 'chest_cm' | 'waist_cm' | 'hip_cm' | 'shoulder_cm' | 'sleeve_cm' | 'neck_cm' | 'inseam_cm' | 'shoe_size';

export const MEASUREMENT_FIELDS: { key: NumericKey & keyof Measurement; label: string; unit: string; hint: string }[] = [
  { key: 'height_cm', label: 'Boy', unit: 'cm', hint: 'Ayakkabısız, dik durarak' },
  { key: 'weight_kg', label: 'Kilo', unit: 'kg', hint: '' },
  { key: 'chest_cm', label: 'Göğüs', unit: 'cm', hint: 'Göğsün en geniş yerinden, koltuk altından' },
  { key: 'waist_cm', label: 'Bel', unit: 'cm', hint: 'Pantolonu giydiğiniz hizadan' },
  { key: 'hip_cm', label: 'Basen', unit: 'cm', hint: 'Kalçanın en geniş yerinden' },
  { key: 'shoulder_cm', label: 'Omuz', unit: 'cm', hint: 'Bir omuz ucundan diğerine, sırttan' },
  { key: 'sleeve_cm', label: 'Kol boyu', unit: 'cm', hint: 'Omuz ucundan bileğe' },
  { key: 'neck_cm', label: 'Yaka', unit: 'cm', hint: 'Boyun çevresi, bir parmak boşlukla' },
  { key: 'inseam_cm', label: 'İç bacak', unit: 'cm', hint: 'Ağdan bileğe' },
  { key: 'shoe_size', label: 'Ayakkabı', unit: '', hint: 'Numara' },
];

export const JACKET_SIZES = ['44', '46', '48', '50', '52', '54', '56', '58', '60'];
export const TROUSER_SIZES = ['44', '46', '48', '50', '52', '54', '56', '58'];
export const SHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
