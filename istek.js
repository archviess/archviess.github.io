// İçerik istekleri sayfası (herkese açık): TMDB'de ara, istek aç, oy ver, not bırak.
import { sb, $, $$, esc, resim } from './ortak.js';
import { TURNSTILE_SITE_KEY, ISTEK_URL, SUPABASE_KEY } from './ayar.js';

const DURUM = { bekliyor: 'Bekliyor', indirilecek: 'İndirilecek', 'sezon-bekleniyor': 'Sezon bekleniyor', indirilebilir: 'İndirilebilir', eklendi: 'Eklendi', reddedildi: 'Reddedildi' };
const SIRA = [['oy', 'En çok oy'], ['yeni', 'En yeni'], ['ad', 'A-Z']];
const durum = { d: null, k: null, sira: 'oy' };
const tarih = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
const OY_ANAHTAR = 'istek_oylari';
const oyVerdi = new Set(JSON.parse(localStorage.getItem(OY_ANAHTAR) || '[]'));
const adHatirla = () => localStorage.getItem('istek_takma_ad') || '';

async function cagri(govde) {
  const r = await fetch(ISTEK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(govde) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.hata || 'Bir sorun oluştu.') + (j.detay ? ' [' + j.detay + ']' : '')), { veri: j });
  return j;
}

let tsYuklu;
function turnstileYukle() {
  return tsYuklu ||= new Promise((ok, hata) => {
    if (window.turnstile) return ok();
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = ok; s.onerror = () => hata(new Error('Robot doğrulaması yüklenemedi.'));
    document.head.append(s);
  });
}
// Bir kutuya Turnstile koyar; belirteç gelince cb(token) çağrılır.
async function robotKutusu(kutu, cb) {
  if (!TURNSTILE_SITE_KEY) { kutu.innerHTML = '<p class="m">İstek gönderme henüz etkin değil.</p>'; return; }
  await turnstileYukle();
  const id = window.turnstile.render(kutu, { sitekey: TURNSTILE_SITE_KEY, theme: document.documentElement.dataset.md === 'light' ? 'light' : 'dark', callback: cb, 'expired-callback': () => cb(''), 'error-callback': () => cb('') });
  return () => { try { window.turnstile.remove(id); } catch {} };
}

function bildir(yazi, hata = false) {
  const el = document.createElement('div');
  el.className = 'bildirim' + (hata ? ' uyari' : '');
  el.textContent = yazi; document.body.append(el);
  setTimeout(() => el.remove(), 4200);
}

export async function istekSayfasi(ana, { admin = false } = {}) {
  document.title = 'İstekler · ARCHVIESS Arşiv';
  ana.innerHTML = `<nav class="tabs"><a class="tab" href="#/" style="text-decoration:none">← Liste</a><button class="tab on">İstekler</button></nav>
    <main class="ist">
      <div class="pn ist-yeni"><h3>İçerik iste</h3>
        <p class="m" style="margin-bottom:8px">Arşivde olmayan bir film veya dizi mi istiyorsun? Adını yaz ya da IMDb/TMDB bağlantısını yapıştır, seç, gönder. Aynı içerik istenmişse oyunu eklenir.</p>
        <div class="ist-ara"><input class="giris" type="search" placeholder="Film/dizi adı, IMDb veya TMDB bağlantısı…" aria-label="İçerik ara" enterkeyhint="search"><button class="btn">Ara</button></div>
        <div class="ist-sonuc"></div></div>
      <div class="chips ist-f"></div>
      <div class="tb"><span>Sırala</span><select class="srt ist-sira">${SIRA.map(([k, a]) => `<option value="${k}"${durum.sira == k ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      <div class="ist-liste"><div class="yukleniyor">Yükleniyor…</div></div></main>`;
  const giris = $('.giris', ana), sonuc = $('.ist-sonuc', ana);
  const ara = async () => {
    const q = giris.value.trim(); if (q.length < 2) return;
    sonuc.innerHTML = '<p class="m">Aranıyor…</p>';
    try {
      const { sonuclar } = await cagri({ islem: 'ara', q });
      sonuc.innerHTML = sonuclar.length ? sonuclar.map(x => `<div class="ist-r">
        <div class="ist-po">${x.poster_yolu ? `<img src="${resim(x.poster_yolu, 'w154')}" alt="" loading="lazy">` : ''}</div>
        <div class="ist-bilgi"><b>${esc(x.baslik)}</b><div class="m">${x.yil || ''} · ${x.tip == 'tv' ? 'Dizi' : 'Film'}</div>
          ${x.arsivde ? `<a class="chip on" href="#/eser/${x.arsivde}">Arşivde var ↗</a>`
            : x.istek ? `<div class="m">Zaten istendi · ${x.oy ?? x.istek.oy} oy · ${DURUM[x.istek.durum] || ''}</div><button class="btn g" data-sec="${x.tip}:${x.id}">Oy ver / not ekle</button>`
            : `<button class="btn" data-sec="${x.tip}:${x.id}">İste</button>`}
          ${x.tip == 'tv' && !x.arsivde ? `<button class="btn g" data-sec="${x.tip}:${x.id}:sezon" title="Dizi var ama bir sezonu eksik">Eksik sezon iste</button>` : ''}</div></div>`).join('') : '<p class="m">Sonuç bulunamadı.</p>';
      sonuc._r = sonuclar;
    } catch (e) { sonuc.innerHTML = `<p class="uyari">${esc(e.message)}</p>`; }
  };
  $('.ist-ara .btn', ana).onclick = ara;
  giris.addEventListener('keydown', e => { if (e.key == 'Enter') ara(); });
  sonuc.addEventListener('click', e => {
    const b = e.target.closest('[data-sec]'); if (!b) return;
    const [tip, id, sezon] = b.dataset.sec.split(':');
    const x = sonuc._r.find(r => r.tip == tip && r.id == +id);
    istekFormu(x, !!sezon, () => listele(ana, admin));
  });
  $('.ist-sira', ana).onchange = e => { durum.sira = e.target.value; listele(ana, admin); };
  ana.addEventListener('click', e => {
    const c = e.target.closest('[data-fd]');
    if (c) { durum.d = durum.d == c.dataset.fd ? null : c.dataset.fd; listele(ana, admin); }
    const k = e.target.closest('[data-fk]');
    if (k) { durum.k = durum.k == k.dataset.fk ? null : k.dataset.fk; listele(ana, admin); }
  });
  listele(ana, admin);
}

async function listele(ana, admin) {
  const kutu = $('.ist-liste', ana);
  let q = sb.from('istekler').select('id,kaynak,tmdb_id,tmdb_tip,sezon_no,baslik,yil,poster_yolu,durum,oy,takma_ad,olusturma,istek_notlari(count)').limit(300);
  if (durum.d) q = q.eq('durum', durum.d);
  if (durum.k) q = q.eq('kaynak', durum.k);
  q = durum.sira == 'oy' ? q.order('oy', { ascending: false }).order('olusturma', { ascending: false }) : durum.sira == 'ad' ? q.order('baslik') : q.order('olusturma', { ascending: false });
  const { data, error } = await q;
  $('.ist-f', ana).innerHTML = [['bekliyor', 'indirilecek', 'sezon-bekleniyor', 'indirilebilir', 'eklendi', 'reddedildi'].map(d => `<button class="chip${durum.d == d ? ' on' : ''}" data-fd="${d}">${DURUM[d]}</button>`).join(''),
    '<span class="sep"></span>', `<button class="chip${durum.k == 'ziyaretci' ? ' on' : ''}" data-fk="ziyaretci">Ziyaretçi</button><button class="chip${durum.k == 'archviess' ? ' on' : ''}" data-fk="archviess">Archviess</button>`].flat().join('');
  if (error) { kutu.innerHTML = '<p class="bos">İstekler henüz hazır değil.</p>'; return; }
  if (!data.length) { kutu.innerHTML = '<p class="bos">Henüz istek yok.</p>'; return; }
  kutu.innerHTML = data.map(r => {
    const n = r.istek_notlari?.[0]?.count || 0;
    return `<article class="ist-k" data-id="${r.id}">
      <div class="ist-po">${r.poster_yolu ? `<img src="${resim(r.poster_yolu, 'w154')}" alt="" loading="lazy">` : ''}</div>
      <div class="ist-bilgi"><b>${esc(r.baslik)}</b>
        <div class="m">${r.yil || ''} · ${r.tmdb_tip == 'tv' ? 'Dizi' : 'Film'}${r.sezon_no ? ` · ${r.sezon_no}. sezon` : ''} · ${r.kaynak == 'archviess' ? 'Archviess' : esc(r.takma_ad || 'Ziyaretçi')} · ${tarih(r.olusturma)}</div>
        <div class="ist-alt"><span class="ist-d d-${r.durum}">${DURUM[r.durum] || r.durum}</span>
          <button class="btn g ist-oy${oyVerdi.has(r.id) ? ' verdi' : ''}" data-oy="${r.id}">▲ <span>${r.oy}</span></button>
          <button class="btn g ist-nb" data-not="${r.id}">💬 ${n}</button></div>
        <div class="ist-notlar" hidden></div></div></article>`;
  }).join('');
  kutu.onclick = async e => {
    const o = e.target.closest('[data-oy]');
    if (o) return oyVer(+o.dataset.oy, o, admin);
    const nb = e.target.closest('[data-not]');
    if (nb) return notlariAc(nb.closest('.ist-k'), +nb.dataset.not, admin);
  };
}

function oyVer(id, dugme) {
  if (oyVerdi.has(id)) return bildir('Bu isteğe zaten oy verdin.');
  robotFormu('Oy ver', '', async (token) => {
    await cagri({ islem: 'oy', istek_id: id, token });
    oyVerdi.add(id); localStorage.setItem(OY_ANAHTAR, JSON.stringify([...oyVerdi]));
    const s = $('span', dugme); s.textContent = +s.textContent + 1; dugme.classList.add('verdi');
    bildir('Oyun eklendi.');
  });
}

async function notlariAc(kart, id, admin) {
  const kutu = $('.ist-notlar', kart);
  if (!kutu.hidden) { kutu.hidden = true; return; }
  kutu.hidden = false; kutu.innerHTML = '<p class="m">Yükleniyor…</p>';
  const yukle = async () => {
    const { data } = await sb.from('istek_notlari').select('id,yazar,takma_ad,metin,olusturma').eq('istek_id', id).order('olusturma');
    $('.ist-nl', kutu).innerHTML = (data || []).map(n => `<div class="ist-n${n.yazar == 'admin' ? ' ad' : ''}"><div class="m"><b>${n.yazar == 'admin' ? 'Archviess' : esc(n.takma_ad || 'Ziyaretçi')}</b> · ${tarih(n.olusturma)}</div><div>${esc(n.metin)}</div></div>`).join('') || '<p class="m">Henüz not yok.</p>';
  };
  kutu.innerHTML = `<div class="ist-nl"></div><button class="btn g ist-ekle">Not bırak</button>`;
  await yukle();
  $('.ist-ekle', kutu).onclick = () => {
    if (admin) {   // admin giriş yapmışsa robot doğrulaması gerekmez
      const t = prompt('Notun:'); if (!t || !t.trim()) return;
      sb.from('istek_notlari').insert({ istek_id: id, yazar: 'admin', metin: t.trim().slice(0, 500) }).then(({ error }) => error ? bildir('Not kaydedilemedi.', true) : yukle());
      return;
    }
    robotFormu('Not bırak', 'not', async (token, alan) => { await cagri({ islem: 'not', istek_id: id, token, takma_ad: alan.takma_ad, not: alan.metin }); bildir('Notun eklendi.'); await yukle(); });
  };
}

// Takma ad + metin + Turnstile içeren küçük pencere. tur: 'not' = metin zorunlu, 'istege' = isteğe bağlı metin, '' = metin yok
function robotFormu(baslik, tur, gonder, ek = '') {
  $('.panel')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="panel ist-p"><button class="xc" aria-label="Kapat">✕</button><h3>${esc(baslik)}</h3>${ek}
    ${tur ? `<textarea class="giris" maxlength="500" rows="4" placeholder="${tur == 'not' ? 'Notun' : 'Not (isteğe bağlı)'} (en fazla 500 karakter, bağlantı yok)"></textarea>` : ''}
    <input class="giris ta" maxlength="40" placeholder="Takma adın (isteğe bağlı)" value="${esc(adHatirla())}" style="margin-top:8px">
    <div class="ts" style="margin:10px 0;min-height:65px"></div>
    <p class="uyari" hidden style="margin-bottom:8px"></p>
    <button class="btn" disabled>Gönder</button></div>`);
  const p = $('.ist-p'); let token = '', temizle;
  const dugme = $('.btn', p), uyari = $('.uyari', p);
  robotKutusu($('.ts', p), t => { token = t; dugme.disabled = !t; }).then(f => temizle = f).catch(e => { uyari.hidden = false; uyari.textContent = e.message; });
  p.addEventListener('click', e => { if (e.target.closest('.xc')) { temizle?.(); p.remove(); } });
  dugme.onclick = async () => {
    const alan = { takma_ad: $('.ta', p).value.trim(), metin: $('textarea', p)?.value.trim() || '' };
    if (tur == 'not' && alan.metin.length < 2) { uyari.hidden = false; uyari.textContent = 'Not boş olamaz.'; return; }
    localStorage.setItem('istek_takma_ad', alan.takma_ad);
    dugme.disabled = true; uyari.hidden = true;
    try { await gonder(token, alan); temizle?.(); p.remove(); }
    catch (e) { uyari.hidden = false; uyari.textContent = e.message; try { window.turnstile.reset(); } catch {} token = ''; }
  };
  return p;
}

function istekFormu(x, sezonlu, bitti) {
  const ek = `<div class="ist-r" style="margin-bottom:8px"><div class="ist-po">${x.poster_yolu ? `<img src="${resim(x.poster_yolu, 'w154')}" alt="">` : ''}</div>
    <div class="ist-bilgi"><b>${esc(x.baslik)}</b><div class="m">${x.yil || ''} · ${x.tip == 'tv' ? 'Dizi' : 'Film'}</div></div></div>
    ${sezonlu ? '<input class="giris sz" type="number" min="1" max="99" inputmode="numeric" placeholder="Hangi sezon eksik? (sayı)" style="margin-bottom:8px">' : ''}`;
  const p = robotFormu('İstek gönder', 'istege', async (token, alan) => {
    const sezon = sezonlu ? +$('.sz', p).value : null;
    if (sezonlu && !sezon) throw new Error('Sezon numarasını yaz.');
    const s = await cagri({ islem: 'ekle', tip: x.tip, id: x.id, sezon, token, takma_ad: alan.takma_ad, not: alan.metin });
    bildir(s.yeni ? 'İsteğin alındı, teşekkürler!' : 'Bu içerik zaten istenmişti, oyun eklendi.');
    bitti();
  }, ek);
}
