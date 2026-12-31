import { createClient } from './kutuphane/supabase-2.120.1.js';
import { SUPABASE_URL, SUPABASE_KEY } from './ayar.js';
import { LOGO_SVG, grupLogosu, MIMARLIK_EKI, TG_SIMGE, GMAIL_SIMGE, ROZETLER } from './logolar.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const resim = (yol, boyut = 'w342') => !yol ? '' : yol.startsWith('http') ? yol : `https://image.tmdb.org/t/p/${boyut}${yol}`;
export const sayi = n => (n ?? 0).toLocaleString('tr-TR');
export const boyut = b => { if (!b) return '–'; const g = b / 1024 ** 3; return g >= 1024 ? (g / 1024).toFixed(2) + ' TB' : g >= 1 ? g.toFixed(1) + ' GB' : (b / 1024 ** 2).toFixed(0) + ' MB'; };
export const sure = sn => { if (!sn) return '–'; const dk = Math.round(sn / 60), s = Math.floor(dk / 60), d = dk % 60; return s ? `${s} sa ${d} dk` : `${d} dk`; };

// Aramada Türkçe harfleri sadeleştir (veritabanındaki "arama" sütunuyla aynı kural)
export const sade = s => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr')
  .replace(/[ıi]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[%_,()]/g, ' ').trim();
// "arama" sütunu olmayan alanlar için aynı duyarsızlığı sağlayan düzenli ifade (PostgREST imatch): "inziva" → "[iıİI]nz[iıİI]v[aâ…]"
const _HARF = { a: 'aàáâãäåā', c: 'cçćč', e: 'eèéêëēě', g: 'gğ', i: 'iıİIìíîïī', n: 'nñń', o: 'oöòóôõøō', s: 'sşšś', u: 'uüùúûū', y: 'yýÿ', z: 'zžźż' };
export const aramaDeseni = s => [...s.normalize('NFC').replace(/[\u0300-\u036f]/g, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')].map(h => {
  const k = _HARF[sade(h)];
  return k ? `[${k}${k.toLocaleUpperCase('en')}]` : /[\p{L}\p{N}]/u.test(h) ? h : '.';
}).join('');

// ─── Görünüm (tema, mod) ───
const H = document.documentElement;
export const TEMALAR = [['tugrul', 'Tuğrul'], ['burkut', 'Bürküt'], ['tulpar', 'Tulpar'], ['boru', 'Börü']];
H.dataset.th = localStorage.getItem('tema') || 'tugrul';
H.dataset.md = localStorage.getItem('mod') || 'dark';

export const DIL = { tr: 'Türkçe', en: 'İngilizce', de: 'Almanca', fr: 'Fransızca', es: 'İspanyolca', it: 'İtalyanca', ja: 'Japonca', ko: 'Korece', zh: 'Çince', cn: 'Çince', ru: 'Rusça', ar: 'Arapça', hi: 'Hintçe', pt: 'Portekizce', fa: 'Farsça', th: 'Tayca', kk: 'Kazakça', id: 'Endonezce', pl: 'Lehçe', nl: 'Felemenkçe', sv: 'İsveççe', da: 'Danca', no: 'Norveççe', tl: 'Filipince' };
const _dn = (() => { try { return new Intl.DisplayNames(['tr'], { type: 'language' }); } catch { return null; } })();
export const dilAdi = k => !k ? '' : DIL[k] || (_dn && (() => { try { const a = _dn.of(k); return a && a != k ? a.charAt(0).toLocaleUpperCase('tr') + a.slice(1) : k.toUpperCase(); } catch { return k.toUpperCase(); } })()) || k.toUpperCase();
// IMDb tarzı ad (tarayıcıdaki gosterim_adi ile aynı kural)
const _sd = s => (s || '').normalize('NFKD').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]/gu, '');
const LATIN_DISI = /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\s\d\P{L}]/u;
const _KIRIL = Object.fromEntries([...'абвгдеёжзийклмнопрстуфхцчшщъыьэюяєіїґ'].map((h, i) => [h, ['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya','ye','i','yi','g'][i]]));
function latinOzgun(d, en) {
  const ozgun = (d.original_title || d.original_name || '').trim();
  if (!LATIN_DISI.test(ozgun)) return ozgun;
  const ulkeler = new Set([...(d.origin_country || []), ...(d.production_countries || []).map(u => u.iso_3166_1)]);
  const alt = (d.alternative_titles?.titles || d.alternative_titles?.results || [])
    .filter(a => a.title && !LATIN_DISI.test(a.title) && _sd(a.title) != _sd(en))
    .map(a => ({ t: a.title, p: (/roma|translit/i.test(a.type || '') ? 2 : 0) + (ulkeler.has(a.iso_3166_1) ? 1 : 0) })).filter(a => a.p);
  if (alt.length) return alt.sort((a, b) => b.p - a.p)[0].t;
  let s = '';
  for (const ch of ozgun) { const k = ch.toLowerCase(), t = _KIRIL[k]; if (t === undefined) { if (LATIN_DISI.test(ch)) return ''; s += ch; } else s += ch != k && t ? t[0].toUpperCase() + t.slice(1) : t; }
  return s;
}
export const tirnaksiz = a => (a || '').replace(/^\s*["“”„«»'‘’]\s*(.+?)\s*["“”«»'‘’]\s*$/, '$1');
export function gosterimAdi(d, yerli = null) { return tirnaksiz(_gosterimAdi(d, yerli)); }
function _gosterimAdi(d, yerli = null) {
  const ozgun = (d.original_title || d.original_name || '').trim(), tr = (d.title || d.name || '').trim(), dil = d.original_language;
  const en = (() => { const l = (d.translations?.translations || []).filter(t => t.iso_639_1 == 'en').sort((a, b) => ({ US: 0, GB: 1 }[a.iso_3166_1] ?? 2) - ({ US: 0, GB: 1 }[b.iso_3166_1] ?? 2));
    for (const t of l) { const a = (t.data?.title || t.data?.name || '').trim(); if (a) return a; } return null; })();
  if (dil == 'tr' || yerli) return dil == 'tr' ? ozgun || tr : tr || ozgun;
  if (dil == 'en') return ozgun || en || tr;
  const lz = LATIN_DISI.test(ozgun) ? latinOzgun(d, en) : ozgun;
  if (!lz) return en || tr;
  if (!ozgun) return en || tr;
  const ozgun2 = lz;
  return en && !_sd(ozgun2).includes(_sd(en)) ? `${en} (${ozgun2})` : ozgun2;
}
const _ul = (() => { try { return new Intl.DisplayNames(['tr'], { type: 'region' }); } catch { return null; } })();
export const ulkeAdi = k => !k ? '' : ULKE[k] || (() => { try { return _ul?.of(k) || k; } catch { return k; } })();
export const ULKE = { TR: 'Türkiye', US: 'ABD', GB: 'Birleşik Krallık', FR: 'Fransa', DE: 'Almanya', JP: 'Japonya', KR: 'Güney Kore', CN: 'Çin', IN: 'Hindistan', IT: 'İtalya', ES: 'İspanya', CA: 'Kanada', AU: 'Avustralya', RU: 'Rusya', KZ: 'Kazakistan', TH: 'Tayland', ID: 'Endonezya', MX: 'Meksika', BR: 'Brezilya', IR: 'İran', NZ: 'Yeni Zelanda', IE: 'İrlanda', BE: 'Belçika', NL: 'Hollanda', SE: 'İsveç', DK: 'Danimarka', NO: 'Norveç', HK: 'Hong Kong', TW: 'Tayvan', LB: 'Lübnan', PH: 'Filipinler' };

// Üst çubuk: logo, arama, rastgele, Telegram, Gmail, görünüm
export function ustCubuk({ arama = true, rastgele = true, admin = false } = {}) {
  document.body.insertAdjacentHTML('afterbegin', ROZETLER);
  const ust = document.createElement('header');
  ust.className = 'top';
  ust.innerHTML = `<a class="logo" href="${admin ? './' : './'}" title="ARCHVIESS Arşiv">${LOGO_SVG}</a>
    ${admin ? '<span class="chip on" style="cursor:default">Admin</span>' : ''}
    <span class="bosluk"></span>
    ${arama ? `<button class="btn g ib srb" title="Ara" aria-label="Ara">🔍</button>
      <input class="ara" type="search" placeholder="Ara: ad, yazar…" aria-label="Ara" enterkeyhint="search">
      <button class="btn g ib ara-kapat" title="Kapat" aria-label="Aramayı kapat">✕</button>` : ''}
    ${rastgele ? `<button class="btn rnd" title="Rastgele öner">🍿<span class="rnd-yazi"> Rastgele</span></button>` : ''}
    ${admin ? '' : `<button class="btn g ib tgb" title="Telegram" aria-label="Telegram grupları">${TG_SIMGE}</button>
    <button class="btn g ib gmb" title="E-posta" aria-label="E-posta">${GMAIL_SIMGE}</button>`}
    <button class="btn g ib pal" title="Görünüm" aria-label="Görünüm">◐</button>`;
  document.body.prepend(ust);
  document.body.insertAdjacentHTML('beforeend', `
    <div class="acilir" id="tgp" hidden><button class="xc">✕</button><b class="bas">Telegram grupları</b>
      <a class="gr" href="https://t.me/+yis7J_q9thw4Y2I0" target="_blank" rel="noopener">${grupLogosu()}<span><b>ARCHVIESS | Arşiv v2</b><br><span class="m">Gruba katıl ↗</span></span></a>
      <a class="gr" href="https://t.me/+L3WT0BGyRX5iYTE8" target="_blank" rel="noopener">${grupLogosu(MIMARLIK_EKI)}<span><b>ARCHVIESS | Mimarlık</b><br><span class="m">Gruba katıl ↗</span></span></a></div>
    <div class="acilir" id="gmp" hidden><button class="xc">✕</button><b class="bas">E-posta</b>
      <a class="gr" href="https://mail.google.com/mail/?view=cm&to=architectsmovies@gmail.com" target="_blank" rel="noopener">${GMAIL_SIMGE.replace('width="20" height="16"', 'width="30" height="24"')}<span><b>architectsmovies@gmail.com</b><br><span class="m">Gmail'de e-posta yaz ↗</span></span></a></div>
    <div class="acilir" id="gorp" hidden style="width:240px"><button class="xc" style="top:6px;right:6px;width:22px;height:22px;font-size:11px">✕</button>
      <b class="bas">Tema</b><div class="chips" style="padding:4px 0 8px;border:0;flex-wrap:wrap">${TEMALAR.map(([k, a]) => `<button class="chip${H.dataset.th == k ? ' on' : ''}" data-th="${k}">${a}</button>`).join('')}</div>
      <b class="bas">Mod</b><div class="chips" style="padding:4px 0 0;border:0">
      <button class="chip${H.dataset.md == 'dark' ? ' on' : ''}" data-md="dark">Koyu ☾</button><button class="chip${H.dataset.md == 'light' ? ' on' : ''}" data-md="light">Açık ☀</button></div></div>`);
  const ac = id => { $$('.acilir').forEach(x => x.hidden = x.id != id || !x.hidden); };
  ust.addEventListener('click', e => {
    if (e.target.closest('.tgb')) ac('tgp');
    else if (e.target.closest('.gmb')) ac('gmp');
    else if (e.target.closest('.pal')) ac('gorp');
    else if (e.target.closest('.srb')) { ust.classList.add('arama-acik'); $('.ara', ust).focus(); }
    else if (e.target.closest('.ara-kapat')) { ust.classList.remove('arama-acik'); const a = $('.ara', ust); if (a.value) { a.value = ''; a.dispatchEvent(new Event('input')); } }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('.acilir .xc')) { e.target.closest('.acilir').hidden = true; return; }
    const t = e.target.closest('#gorp [data-th]');
    if (t) { H.dataset.th = t.dataset.th; localStorage.setItem('tema', t.dataset.th); $$('#gorp [data-th]').forEach(x => x.classList.toggle('on', x == t)); }
    const m = e.target.closest('#gorp [data-md]');
    if (m) { H.dataset.md = m.dataset.md; localStorage.setItem('mod', m.dataset.md); $$('#gorp [data-md]').forEach(x => x.classList.toggle('on', x == m)); }
    if (!e.target.closest('.acilir') && !e.target.closest('.top')) $$('.acilir').forEach(x => x.hidden = true);
  });
  return ust;
}

export function rozetler(konumlar = [], telegram = false) {
  const r = [...(konumlar || [])];
  if (telegram) r.push('telegram');
  if (!r.length) return '';
  return `<span class="rz">${r.map(k => `<span title="${{ drive: 'Drive', harddisk: 'Harddisk', telegram: 'Telegram', kutuphane: 'Oyun kütüphanesi' }[k] || k}"><svg><use href="#${k}"/></svg></span>`).join('')}</span>`;
}

// Kitap bilgisi: listede ayrı sütun olarak, detayda bilgiler içinde gelir
export const kitapBilgi = e => e.kitap || e.bilgiler?.kitap || null;
// Kitap kapağı: çoğu kare, bir kısmı dikey. Kırpılmasın diye bulanık kopyasının üstünde bütün gösterilir; kapak yoksa ad ve yazar yazılır.
function kitapKapagi(e, k, p) {
  if (p) return `<img class="kb" src="${p}" alt="" loading="lazy" decoding="async"><img class="ko" src="${p}" alt="" loading="lazy" decoding="async">`;
  const ton = [...(k.yazar || e.baslik)].reduce((t, h) => (t * 31 + h.codePointAt(0)) % 360, 7);   // aynı yazarın kapakları aynı renkte
  return `<span class="ky" style="--ton:${ton}"><b>${esc(e.baslik)}</b><i></i><span>${esc(k.yazar || '')}</span></span>`;
}
export function posterHtml(e, boyutu = 'w342') {
  const p = resim(e.poster_yolu, boyutu), k = kitapBilgi(e);
  if (k) return kitapKapagi(e, k, p);
  return p ? `<img src="${p}" alt="" loading="lazy" decoding="async">` : `<span class="yok"><svg viewBox="0 0 560 97" aria-hidden="true"><use href="#logo"/></svg><span>${esc(e.baslik)}</span></span>`;
}
