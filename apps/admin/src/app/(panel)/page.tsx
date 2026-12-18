import { redirect } from 'next/navigation';

export default function Home() {
  redirect('/musteriler');
}

// Yönetim paneli her istekte güncel veriyi okur; önceden oluşturulmaz.
export const instant = false;
