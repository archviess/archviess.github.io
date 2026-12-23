// Herkese açık (publishable) anahtar: tarayıcıda görünmesi normaldir, veriyi RLS kuralları korur.
export const SUPABASE_URL = 'https://auxuoxupxooucamnrxah.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Fcj6bWQBSEiKWCUb0KkRBg_ZdBvHSIQ';
// İçerik istekleri: Cloudflare Turnstile SITE anahtarı (herkese açık olabilir; gizli anahtar sadece Supabase'te). Boşsa istek formu kapalı kalır.
export const TURNSTILE_SITE_KEY = '0x4AAAAAAG-FbzpWTGBgHmK3';
export const ISTEK_URL = SUPABASE_URL + '/functions/v1/istek';
