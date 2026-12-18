import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { ConsentKind } from './types';

export const CONSENT_LABELS: Record<ConsentKind, string> = {
  aydinlatma: 'Aydınlatma Metni',
  acik_riza_olcu: 'Ölçü ve profil verisi için açık rıza',
  ticari_ileti_push: 'Uygulama bildirimi',
  ticari_ileti_sms: 'SMS',
  ticari_ileti_email: 'E-posta',
  ticari_ileti_arama: 'Telefonla arama',
};

function deviceInfo() {
  return [Device.manufacturer, Device.modelName, `${Platform.OS} ${Device.osVersion ?? ''}`, `app ${Application.nativeApplicationVersion ?? ''}`]
    .filter(Boolean)
    .join(' · ');
}

/** Güncel onay metni sürümlerini getirir (kind -> id). */
export async function latestConsentTexts() {
  const { data, error } = await supabase
    .from('consent_texts')
    .select('id, kind, version, body, published_at')
    .order('published_at', { ascending: false });
  if (error) throw error;
  const byKind = new Map<string, { id: string; version: string; body: string }>();
  for (const row of data ?? []) if (!byKind.has(row.kind)) byKind.set(row.kind, row);
  return byKind;
}

function textKindFor(kind: ConsentKind) {
  if (kind === 'aydinlatma') return 'aydinlatma';
  if (kind === 'acik_riza_olcu') return 'acik_riza_olcu';
  return 'ticari_ileti';
}

/**
 * Onay kararlarını kaydeder. Her karar yeni bir satırdır; eski kayıtlar
 * değiştirilmez. IP ve tarayıcı bilgisi sunucu tarafında eklenir.
 */
export async function recordConsents(userId: string, decisions: Partial<Record<ConsentKind, boolean>>) {
  const texts = await latestConsentTexts();
  const device = deviceInfo();
  const rows = Object.entries(decisions).map(([kind, granted]) => ({
    customer_id: userId,
    kind,
    granted: Boolean(granted),
    consent_text_id: texts.get(textKindFor(kind as ConsentKind))?.id ?? null,
    device,
  }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('consent_records').insert(rows);
  if (error) throw error;
}

/** Müşterinin her türdeki güncel onay durumu. */
export async function myConsentStatus(userId: string) {
  const { data, error } = await supabase
    .from('consent_status')
    .select('kind, granted, decided_at')
    .eq('customer_id', userId);
  if (error) throw error;
  const map: Partial<Record<ConsentKind, boolean>> = {};
  for (const row of data ?? []) map[row.kind as ConsentKind] = row.granted;
  return map;
}
