import { sb, $, $$, esc, resim, sayi, boyut, sure, sade, aramaDeseni, ustCubuk, rozetler, posterHtml, DIL, ULKE, dilAdi, ulkeAdi } from './ortak.js';

const SAYFA = 60;
const LISTE_ALANLAR = 'id,baslik,ozgun_baslik,yil,yil_bitis,poster_yolu,imdb_puan,tmdb_puan,konumlar,arsivde,telegramda,yerli,kategori_id,turler,yapi,orijinal_dil,kisa,ses_ozet,platformlar:bilgiler->platformlar,kitap:bilgiler->kitap';
const TURLER = ['Aksiyon', 'Macera', 'Animasyon', 'Komedi', 'Suç', 'Belgesel', 'Dram', 'Aile', 'Fantastik', 'Tarih', 'Korku', 'Gizem', 'Romantik', 'Bilim-Kurgu', 'Gerilim', 'Savaş'];
const OYUN_TURLERI = ['Aksiyon', 'Macera', 'Rol Yapma', 'Strateji', 'Simülasyon', 'Nişancı', 'Yarış', 'Spor', 'Bulmaca', 'Platform', 'Dövüş', 'Taktik', 'Sıra Tabanlı Strateji', 'Gerçek Zamanlı Strateji', 'Kes-Biç', 'Bağımsız'];
const KUTUPHANELER = ['GOG', 'Steam', 'Epic', 'Xbox', 'Amazon Prime', 'Amazon Luna'];
const SEKMELER = [['arsiv', 'Arşiv'], ['izl', "Archviess'in İzledikleri"], ['tg', 'Telegram']];

let KAT = [];           // kategoriler
let ADMIN = false;
const durum = JSON.parse(sessionStorage.getItem('liste') || 'null') || { sekme: 'arsiv', kat: null, yerli: null, sira: 'ad', q: '', f: {}, gorunum: localStorage.getItem('gorunum') || 'grid' };
let sayfa = 0, bitti = false, yukleniyor = false, istekNo = 0;

const ust = ustCubuk();
const ana = document.createElement('div');
document.body.append(ana);

// ─── Yardımcılar ───
const katAdi = id => KAT.find(k => k.id == id)?.ad || '';
const METIN = { kisaltilmis: 'Kısaltılmış', ozet: 'Özet' };   // tam metin ayrıca yazılmaz
const KITAP_KAT = ['sesli-kitap', 'pdf-kitap', 'cizgi-roman'];
const GENEL_DISI = ['sesli-kitap', 'pdf-kitap', 'cizgi-roman'];   // Telegram genel listesinde durmaz: kendi düğmesiyle ya da aramayla çıkar
const genelDisi = q => q.not('kategori_id', 'in', `(${KAT.filter(k => GENEL_DISI.includes(k.slug)).map(k => k.id).join(',')})`);
const puanYazi = e => e.imdb_puan ? `★ ${e.imdb_puan}` : e.tmdb_puan ? `★ ${e.tmdb_puan}` : '';
const yilYazi = e => e.yil ? (e.yil_bitis && e.yil_bitis != e.yil ? `${e.yil}–${e.yil_bitis}` : e.yapi == 'dizi' && !e.yil_bitis ? `${e.yil}–` : e.yil) : '';
function kaydet() { sessionStorage.setItem('liste', JSON.stringify(durum)); }

function kart(e, { izlendi = false, gitti = false } = {}) {
  const dil = e.orijinal_dil && e.orijinal_dil != 'tr' ? dilAdi(e.orijinal_dil) : '';
  const k = e.kitap;
  const alt = (k ? [katAdi(e.kategori_id), k.sayi_adedi > 1 ? `${sayi(k.sayi_adedi)} sayı` : '', k.sure_sn ? sure(k.sure_sn) : '', METIN[k.metin]] : e.platformlar?.length ? [yilYazi(e), e.platformlar.join(', ')] : [yilYazi(e), puanYazi(e), e.yerli ? 'Yerli' : dil, e.kisa ? 'Kısa film' : katAdi(e.kategori_id)]).filter(Boolean).join(' · ');
  return `<a class="it${izlendi ? ' w' : ''}${gitti ? ' gone' : ''}" href="#/eser/${e.id}" title="${esc(e.baslik)}${k?.yazar ? ' · ' + esc(k.yazar) : ''}">
    <div class="po">${posterHtml(e)}${durum.sekme == 'tg' ? rozetler([], true) : rozetler(e.konumlar)}</div>
    <div class="x"><div class="t">${esc(e.baslik)}</div>${k?.yazar ? `<div class="yz">${esc(k.yazar)}</div>` : ''}<div class="m">${esc(alt)}</div></div></a>`;
}

// ─── Sorgu ───
function filtreUygula(q, tablo) {
  const f = durum.f;
  if (durum.kat) q = q.eq('kategori_id', durum.kat);
  if (durum.yerli !== null) q = q.eq('yerli', durum.yerli);
  if (durum.q) q = tablo == 'eserler' ? q.or([`arama.ilike."%${sade(durum.q).replace(/["\\]/g, ' ')}%"`, ...['yazar', 'seslendiren', 'isbn'].map(k => `bilgiler->kitap->>${k}.imatch."${aramaDeseni(durum.q)}"`)].join(',')) : q.or(['baslik', 'ozgun_baslik', 'tr_baslik'].map(k => `${k}.imatch."${aramaDeseni(durum.q)}"`).join(','));
  // izlenenler tablosunda tmdb_puan yok: orada sadece IMDb puanı
  if (f.pmin) q = tablo == 'eserler' ? q.or(`imdb_puan.gte.${f.pmin},and(imdb_puan.is.null,tmdb_puan.gte.${f.pmin})`) : q.gte('imdb_puan', f.pmin);
  if (f.pmax) q = tablo == 'eserler' ? q.or(`imdb_puan.lte.${f.pmax},and(imdb_puan.is.null,tmdb_puan.lte.${f.pmax})`) : q.lte('imdb_puan', f.pmax);
  if (f.ymin) q = q.gte('yil', f.ymin);
  if (f.ymax) q = q.lte('yil', f.ymax);
  if (f.tur) q = q.contains('turler', [f.tur]);
  if (f.dil) q = q.eq('orijinal_dil', f.dil);
  if (f.konum && tablo == 'eserler') q = q.contains('konumlar', [f.konum]);
  if (f.kisa && tablo == 'eserler') q = q.eq('kisa', true);
  if (f.kutuphane && tablo == 'eserler') q = q.filter('bilgiler->platformlar', 'cs', JSON.stringify([f.kutuphane]));
  if (f.ses && tablo == 'eserler') q = f.ses == 'tr' ? q.overlaps('ses_ozet', ['dual', 'tr_ses', 'tr_ses_harici']) : q.contains('ses_ozet', [f.ses]);
  return q;
}
function sirala(q) {
  switch (durum.sira) {
    case 'yilyeni': return q.order('yil', { ascending: false, nullsFirst: false }).order('siralama_adi');
    case 'yileski': return q.order('yil', { ascending: true, nullsFirst: false }).order('siralama_adi');
    case 'puan': q = q.order('imdb_puan', { ascending: false, nullsFirst: false }); return durum.sekme == 'izl' ? q : q.order('tmdb_puan', { ascending: false, nullsFirst: false });
    case 'yeni': return q.order(durum.sekme == 'izl' ? 'olusturma' : 'eklenme', { ascending: false });
    default: return q.order('siralama_adi');
  }
}
async function sayfaGetir(n) {
  const bas = n * SAYFA, son = bas + SAYFA - 1;
  if (durum.sekme == 'izl') {
    const iz = durum.f.izdurum;
    let q = sb.from('izlenenler').select(`id,eser_id,baslik,ozgun_baslik,yil,poster_yolu,imdb_puan,yerli,kategori_id,turler,orijinal_dil,eserler${iz ? '!inner' : ''}(id,konumlar,arsivde,poster_yolu,tmdb_puan,yil_bitis,yapi)`, { count: n == 0 ? 'exact' : undefined });
    if (iz == 'arsiv') q = q.eq('eserler.arsivde', true);
    if (iz == 'silinen') q = q.eq('eserler.arsivde', false);
    q = sirala(filtreUygula(q, 'izlenenler')).range(bas, son);
    const { data, count, error } = await q;
    if (error) throw error;
    return { count, html: data.map(i => {
      const e = { ...(i.eserler || {}), ...i, id: i.eserler?.id, poster_yolu: i.poster_yolu || i.eserler?.poster_yolu, tmdb_puan: i.eserler?.tmdb_puan };
      const gitti = !i.eserler || !i.eserler.arsivde;
      return e.id ? kart(e, { izlendi: true, gitti }) : kart({ ...e, id: 'i' + i.id }, { izlendi: true, gitti: true });
    }).join('') };
  }
  let q = sb.from('eserler').select(LISTE_ALANLAR + ',izlenenler(id)', { count: n == 0 ? 'exact' : undefined });
  q = q.eq(durum.sekme == 'tg' ? 'telegramda' : 'arsivde', true);
  if (durum.sekme == 'tg' && !durum.kat && !durum.q) q = genelDisi(q);
  q = sirala(filtreUygula(q, 'eserler')).range(bas, son);
  const { data, count, error } = await q;
  if (error) throw error;
  return { count, html: data.map(e => kart(e, { izlendi: e.izlenenler?.length > 0 })).join('') };
}

// ─── Liste ekranı ───
function listeIskelet() {
  const katlar = KAT.filter(k => durum.sekme == 'arsiv' ? k.arsivde : durum.sekme == 'tg' ? k.telegramda : k.izlenebilir);
  const nf = Object.values(durum.f).filter(Boolean).length;
  ana.innerHTML = `
    <nav class="tabs">${SEKMELER.map(([k, a]) => `<button class="tab${durum.sekme == k ? ' on' : ''}" data-sekme="${k}">${a} <small class="sk-${k}"></small></button>`).join('')}
      <button class="tab" data-git="#/istek">İstekler</button><button class="tab" data-git="#/istatistik">İstatistik</button></nav>
    <div class="chips">${katlar.map(k => `<button class="chip${durum.kat == k.id ? ' on' : ''}" data-kat="${k.id}">${esc(k.ad)}</button>`).join('')}
      <span class="sep"></span><button class="chip${durum.yerli === true ? ' on' : ''}" data-yerli="1">Yerli</button><button class="chip${durum.yerli === false ? ' on' : ''}" data-yerli="0">Yabancı</button></div>
    <div class="tb"><span>Sırala</span><select class="srt">
      <option value="ad">Alfabetik (A-Z)</option><option value="yilyeni">Yıl (yeniden eskiye)</option><option value="yileski">Yıl (eskiden yeniye)</option>
      <option value="puan">IMDb puanı (yüksek önce)</option><option value="yeni">Eklenme (yeni önce)</option></select>
      <span class="bosluk"></span>
      <button class="btn g ib vb${durum.gorunum == 'grid' ? ' on' : ''}" data-v="grid" title="Poster">▦</button>
      <button class="btn g ib vb${durum.gorunum == 'list' ? ' on' : ''}" data-v="list" title="Liste">☰</button>
      <button class="btn g flt">Filtre${nf ? ` (${nf})` : ''}</button></div>
    <main><div class="sayac"></div><div class="grid${durum.gorunum == 'list' ? ' list' : ''}"></div><div class="son"></div></main>`;
  $('.srt', ana).value = durum.sira;
  sekmeSayilari();
  yenile();
}
async function sekmeSayilari() {
  const say = async (t, s) => {
    let q = sb.from(t).select('id', { count: 'exact', head: true });
    if (s) q = q.eq(s, true);
    return (await (s == 'telegramda' ? genelDisi(q) : q)).count;
  };
  const [a, i, t] = await Promise.all([say('eserler', 'arsivde'), say('izlenenler'), say('eserler', 'telegramda')]);
  const yaz = (k, n) => { const el = $(`.sk-${k}`); if (el) el.textContent = n ? sayi(n) : ''; };
  yaz('arsiv', a); yaz('izl', i); yaz('tg', t);
}
async function yenile() {
  sayfa = 0; bitti = false;
  const no = ++istekNo;
  $('.grid', ana).innerHTML = ''; $('.son', ana).textContent = 'Yükleniyor…';
  try {
    const { count, html } = await sayfaGetir(0);
    if (no != istekNo) return;
    $('.sayac', ana).textContent = `${sayi(count)} içerik` + (Object.values(durum.f).some(Boolean) || durum.q ? ' · filtre uygulandı' : '');
    $('.grid', ana).innerHTML = html || '';
    bitti = (count ?? 0) <= SAYFA;
    $('.son', ana).textContent = !count ? 'Bu seçimle içerik yok.' : bitti ? '' : '';
    gozlemle();
  } catch (e) { $('.son', ana).textContent = 'Liste yüklenemedi: ' + e.message; }
}
async function devam() {
  if (bitti || yukleniyor) return;
  yukleniyor = true; const no = istekNo;
  try {
    const { html } = await sayfaGetir(++sayfa);
    if (no != istekNo) return;
    if (!html) bitti = true; else $('.grid', ana).insertAdjacentHTML('beforeend', html);
    if (html.split('class="it').length - 1 < SAYFA) bitti = true;
  } finally { yukleniyor = false; }
}
let gozlemci;
function gozlemle() {
  gozlemci?.disconnect();
  gozlemci = new IntersectionObserver(es => { if (es[0].isIntersecting) devam(); }, { rootMargin: '800px' });
  gozlemci.observe($('.son', ana));
}

ana.addEventListener('click', e => {
  const s = e.target.closest('[data-sekme]');
  if (s) { durum.sekme = s.dataset.sekme; const k = KAT.find(x => x.id == durum.kat); if (k && !(durum.sekme == 'arsiv' ? k.arsivde : durum.sekme == 'tg' ? k.telegramda : k.izlenebilir)) durum.kat = null; kaydet(); listeIskelet(); return; }
  const g = e.target.closest('[data-git]'); if (g) { location.hash = g.dataset.git; return; }
  const k = e.target.closest('[data-kat]');
  if (k) { durum.kat = durum.kat == k.dataset.kat ? null : +k.dataset.kat; $$('[data-kat]', ana).forEach(x => x.classList.toggle('on', x.dataset.kat == durum.kat)); kaydet(); yenile(); return; }
  const y = e.target.closest('[data-yerli]');
  if (y) { const v = y.dataset.yerli == '1'; durum.yerli = durum.yerli === v ? null : v; $$('[data-yerli]', ana).forEach(x => x.classList.toggle('on', durum.yerli === (x.dataset.yerli == '1'))); kaydet(); yenile(); return; }
  const v = e.target.closest('.vb');
  if (v) { durum.gorunum = v.dataset.v; localStorage.setItem('gorunum', durum.gorunum); $$('.vb', ana).forEach(x => x.classList.toggle('on', x == v)); $('.grid', ana).classList.toggle('list', durum.gorunum == 'list'); kaydet(); return; }
  if (e.target.closest('.flt')) { filtrePaneli(); return; }
  const it = e.target.closest('a.it[href^="#/eser/i"]'); if (it) e.preventDefault();
});
ana.addEventListener('change', e => { if (e.target.closest('.srt')) { durum.sira = e.target.value; kaydet(); yenile(); } });

// Arama
const araKutusu = $('.ara', ust);
araKutusu.value = durum.q;
let araZaman;
araKutusu.addEventListener('input', () => {
  clearTimeout(araZaman);
  araZaman = setTimeout(() => { durum.q = araKutusu.value.trim(); kaydet(); if (!location.hash.startsWith('#/') || location.hash == '#/') yenile(); else location.hash = '#/'; }, 300);
});

// ─── Filtre paneli ───
function panelAc(html) {
  $('.panel')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="panel">${html}</div>`);
  const p = $('.panel');
  p.addEventListener('click', e => { if (e.target.closest('.xc')) p.remove(); });
  return p;
}
const ch = (grup, deger, yazi, on) => `<button class="chip${on ? ' on' : ''}" data-g="${grup}" data-d="${deger}">${yazi}</button>`;
function filtrePaneli() {
  const f = durum.f;
  const slug = KAT.find(k => k.id == durum.kat)?.slug, oyun = slug == 'pc-oyun', kitap = KITAP_KAT.includes(slug);
  const p = panelAc(`<button class="xc">✕</button><h3>Filtre</h3>
    ${oyun || kitap ? '' : `<div class="fr"><span>IMDb puanı</span><div class="chips">${ch('p', '-6', '6 ve altı', f.pmax == 6)}${[6, 7, 8].map(n => ch('p', n, n + '+', f.pmin == n)).join('')}</div></div>`}
    <div class="fr"><span>Yıl</span><div class="chips">${ch('y', '-1990', '1990 ve öncesi', f.ymax == 1990)}${[1990, 2000, 2010, 2020].map(n => ch('y', n, n + '+', f.ymin == n)).join('')}</div></div>
    ${oyun ? `<div class="fr"><span>Kütüphane</span><div class="chips">${KUTUPHANELER.map(t => ch('b', t, t, f.kutuphane == t)).join('')}</div></div>`
      : kitap ? '' : `<div class="fr"><span>Orijinal dil</span><div class="chips dil-sec"><span class="m">Yükleniyor…</span></div></div>`}
    ${kitap ? '' : `<div class="fr"><span>Tür</span><div class="chips">${(oyun ? OYUN_TURLERI : TURLER).map(t => ch('t', t, t, f.tur == t)).join('')}</div></div>`}
    ${durum.sekme == 'izl' ? `<div class="fr"><span>Durum</span><div class="chips">${ch('a', 'arsiv', 'Arşivde', f.izdurum == 'arsiv')}${ch('a', 'silinen', 'İzleyip sildiklerim', f.izdurum == 'silinen')}</div></div>` : ''}
    ${durum.sekme == 'arsiv' ? `<div class="fr"><span>Konum</span><div class="chips">${ch('k', 'drive', 'Drive', f.konum == 'drive')}${ch('k', 'harddisk', 'Harddisk', f.konum == 'harddisk')}${ch('k', 'kutuphane', 'Oyun kütüphanesi', f.konum == 'kutuphane')}</div></div>
    ${oyun ? '' : `<div class="fr"><span>Ses / altyazı</span><div class="chips">${ch('s', 'tr', 'Türkçe ses', f.ses == 'tr')}${ch('s', 'tr_altyazi', 'Türkçe altyazı', f.ses == 'tr_altyazi')}</div></div>
    <div class="fr"><span>Süre</span><div class="chips">${ch('z', '1', 'Kısa film', f.kisa)}</div></div>`}` : ''}
    <button class="btn uygula">Uygula</button> <button class="btn g temizle">Temizle</button>`);
  if (!oyun && !kitap) sb.rpc('diller', { sekme: durum.sekme }).then(({ data }) => {
    const l = data || [];
    if (f.dil && !l.some(x => x.dil == f.dil)) l.unshift({ dil: f.dil, adet: 0 });
    $('.dil-sec', p).innerHTML = l.map(x => ch('d', x.dil, `${esc(dilAdi(x.dil))} <small>${sayi(x.adet)}</small>`, f.dil == x.dil)).join('') || '<span class="m">Dil bilgisi yok</span>';
  });
  p.addEventListener('click', e => {
    const c = e.target.closest('[data-g]');
    if (c) { const on = c.classList.contains('on'); $$(`[data-g="${c.dataset.g}"]`, p).forEach(x => x.classList.remove('on')); if (!on) c.classList.add('on'); }
    const sec = g => $(`[data-g="${g}"].on`, p)?.dataset.d || '';
    if (e.target.closest('.uygula')) {
      const pp = sec('p'), yy = sec('y');
      durum.f = { dil: sec('d'), pmin: pp && pp[0] != '-' ? +pp : 0, pmax: pp[0] == '-' ? -pp : 0, ymin: yy && yy[0] != '-' ? +yy : 0, ymax: yy[0] == '-' ? -yy : 0, tur: sec('t'), konum: sec('k'), ses: sec('s'), kisa: !!sec('z'), kutuphane: sec('b'), izdurum: sec('a') };
      kaydet(); p.remove(); listeIskelet();
    }
    if (e.target.closest('.temizle')) { durum.f = {}; kaydet(); p.remove(); listeIskelet(); }
  });
}

// ─── Rastgele öneri ───
const rs = { p: 7, kat: null, yerli: null, liste: 'arsiv' };
$('.rnd', ust).addEventListener('click', () => {
  const katlar = KAT.filter(k => k.arsivde && k.izlenebilir);
  const p = panelAc(`<button class="xc">✕</button><h3>🍿 Rastgele öner</h3>
    <div class="fr"><span>IMDb puanı</span><div class="chips">${[6, 7, 8].map(n => ch('p', n, n + '+', rs.p == n)).join('')}</div></div>
    <div class="fr"><span>Kategori</span><div class="chips">${katlar.map(k => ch('k', k.id, esc(k.ad), rs.kat == k.id)).join('')}</div></div>
    <div class="fr"><span>Yerli / Yabancı</span><div class="chips">${ch('y', '1', 'Yerli', rs.yerli === true)}${ch('y', '0', 'Yabancı', rs.yerli === false)}</div></div>
    <div class="fr"><span>Liste</span><div class="chips">${ch('l', 'arsiv', 'Arşiv', rs.liste == 'arsiv')}${ch('l', 'izlenmemis', 'İzlemediklerim', rs.liste == 'izlenmemis')}</div></div>
    <button class="btn oner">Öner</button><div class="sonuc" hidden></div>`);
  p.addEventListener('click', async e => {
    const c = e.target.closest('[data-g]');
    if (c) {
      const g = c.dataset.g, on = c.classList.contains('on');
      if (g == 'p' || g == 'l') { $$(`[data-g="${g}"]`, p).forEach(x => x.classList.toggle('on', x == c)); if (g == 'p') rs.p = +c.dataset.d; else rs.liste = c.dataset.d; }
      else { $$(`[data-g="${g}"]`, p).forEach(x => x.classList.remove('on')); if (!on) c.classList.add('on'); if (g == 'k') rs.kat = on ? null : +c.dataset.d; else rs.yerli = on ? null : c.dataset.d == '1'; }
    }
    if (!e.target.closest('.oner')) return;
    const sonuc = $('.sonuc', p); sonuc.hidden = false; sonuc.innerHTML = '<span class="m">Aranıyor…</span>';
    const sorgu = (sec, head) => {
      let q = sb.from('eserler').select(sec, head ? { count: 'exact', head: true } : undefined).eq('arsivde', true)
        .or(`imdb_puan.gte.${rs.p},and(imdb_puan.is.null,tmdb_puan.gte.${rs.p})`);
      q = rs.kat ? q.eq('kategori_id', rs.kat) : q.in('kategori_id', katlar.map(k => k.id));
      if (rs.yerli !== null) q = q.eq('yerli', rs.yerli);
      if (rs.liste == 'izlenmemis') q = q.is('izlenenler', null);
      return q;
    };
    const ek = rs.liste == 'izlenmemis' ? ',izlenenler!left(id)' : '';
    const { count } = await sorgu('id' + ek, true);
    if (!count) { sonuc.innerHTML = '<span class="m">Bu seçimle içerik yok.</span>'; return; }
    const { data } = await sorgu(LISTE_ALANLAR + ek).order('id').range(...(n => [n, n])(Math.floor(Math.random() * count)));
    const x = data[0];
    sonuc.innerHTML = `<div class="po">${posterHtml(x, 'w185')}</div><div><b>${esc(x.baslik)}</b>
      <div class="m">${[yilYazi(x), puanYazi(x), katAdi(x.kategori_id), x.yerli ? 'Yerli' : ''].filter(Boolean).join(' · ')}</div>
      <div style="margin-top:8px"><button class="btn oner">Başka öner</button> <a class="btn g" href="#/eser/${x.id}">Detaya git</a></div></div>`;
  });
  p.addEventListener('click', e => { if (e.target.closest('a[href^="#/eser/"]')) p.remove(); });
});

// ─── Detay ───
// Telegram dosya adı yalnızca admine açık: ziyaretçi bu sütunları okur, '*' yazılırsa sorgu reddedilir (göç 030)
const TG_ACIK = 'id,sezon_no,bolum_no,surum,baslik,v2_konu_id,v2_mesaj_id,silindi,boyut,sure_sn';
const V2_KONU = 'https://t.me/c/3041806883/';   // Arşiv v2 konusu; yalnızca grup üyelerinde açılır
const tgAdi = t => (ADMIN && t.dosya_adi) || t.baslik || [t.sezon_no != null && t.bolum_no != null ? `S${t.sezon_no} B${t.bolum_no}` : t.bolum_no != null ? `${t.bolum_no}. bölüm` : '', t.surum].filter(Boolean).join(' · ') || 'Video';
function v2Baglantilari(tg) {
  // v2_mesaj_id varsa (maçlar) bağlantı doğrudan videoya, yoksa konuya gider
  const adresler = new Map();
  for (const t of tg) if (t.v2_konu_id) {
    const url = V2_KONU + Number(t.v2_konu_id) + (t.v2_mesaj_id ? '/' + Number(t.v2_mesaj_id) : '');
    if (!adresler.has(url)) adresler.set(url, t);
  }
  if (!adresler.size) return '';
  const ek = (t, i) => adresler.size < 2 ? '' : t.v2_mesaj_id ? `: ${esc(t.surum || 'Video ' + (i + 1))}` : ` (${i + 1})`;
  return `<div class="baglar">${[...adresler].map(([url, t], i) => `<a href="${url}" target="_blank" rel="noopener">Arşiv v2'de aç${ek(t, i)} ↗</a>`).join('')}</div><div class="m">Bağlantı yalnızca Arşiv v2 grubunun üyelerinde açılır.</div>`;
}
async function detay(id) {
  window.scrollTo(0, 0);
  ana.innerHTML = '<div class="yukleniyor">Yükleniyor…</div>';
  const { data: e, error } = await sb.from('eserler').select(`*,sezonlar(*,bolumler(*)),telegram_ogeleri(${ADMIN ? '*' : TG_ACIK}),izlenenler(id)`).eq('id', id).single();
  if (error || !e) { ana.innerHTML = '<main><p class="bos">İçerik bulunamadı.</p><a class="geri" href="#/">← Listeye dön</a></main>'; return; }
  document.title = `${e.baslik} · ARCHVIESS Arşiv`;
  const b = e.bilgiler || {};
  if (b.kitap && KAT.find(k => k.id == e.kategori_id)?.slug == 'cizgi-roman') {
    let ogeler, kayitlar;
    try { [ogeler, kayitlar] = await cizgiOgeleri(id); }
    catch { ana.innerHTML = '<main><p class="bos">Sayılar yüklenemedi, sayfayı yenileyip tekrar dene.</p><a class="geri" href="#/">← Listeye dön</a></main>'; return; }
    if (location.hash != `#/eser/${id}`) return;   // uzun seri yüklenirken başka sayfaya geçildi
    ana.innerHTML = cizgiDetay(e, b.kitap, ogeler, kayitlar); return;
  }
  if (b.kitap) {
    // GİZLİ grubun mesaj numaraları yalnız yönetici okuyabilen telegram_kayitlari'nda; ziyaretçiye hiç istenmez
    const kayitlar = ADMIN ? (await sb.from('telegram_kayitlari').select('oge_id,konu_id,mesaj_id,depolar(kimlik)').in('oge_id', e.telegram_ogeleri.map(t => t.id)).order('mesaj_id')).data || [] : [];
    ana.innerHTML = kitapDetay(e, b.kitap, kayitlar); return;
  }
  let dosyalar = [];
  if (ADMIN) { const r = await sb.from('dosyalar').select('*,depolar(ad,tip,son_harf,ayarlar)').eq('eser_id', id).order('sezon_no').order('bolum_no'); dosyalar = r.data || []; }
  const izlendi = e.izlenenler?.length > 0;
  const sezonlar = (e.sezonlar || []).sort((a, b) => a.no - b.no);
  const teknik = d => [d.cozunurluk, d.video_codec, d.hdr, d.bit_hizi ? (d.bit_hizi / 1e6).toFixed(1) + ' Mbps' : '', (d.ses || []).map(s => (s.dil || '?').toUpperCase()).join('/'), boyut(d.boyut)].filter(Boolean).join(' · ');
  const eksikAcik = true;
  const sezonHtml = sezonlar.map(s => {
    const varOlan = s.bolum_sayisi_arsiv || 0, top = s.bolum_sayisi_tmdb || varOlan;
    if (!varOlan && e.arsivde && !eksikAcik) return '';
    const bolumler = (s.bolumler || []).sort((a, b) => a.no - b.no);
    const dos = dosyalar.filter(d => d.sezon_no == s.no);
    return `<details class="sea${varOlan ? '' : ' miss'}"><summary><b>Sezon ${s.no}${s.yayin_yili ? ' · ' + s.yayin_yili : ''}</b>
      <span class="m">${varOlan ? `${varOlan}/${top} bölüm` : `arşivde yok · TMDB'de ${top} bölüm`}</span></summary>
      ${varOlan ? `<div class="bar2"><i style="width:${Math.min(100, varOlan / Math.max(top, 1) * 100)}%"></i></div>` : ''}
      ${bolumler.map(bl => { const d = dos.find(x => x.bolum_no <= bl.no && (x.bolum_bitis || x.bolum_no) >= bl.no);
        return `<div class="ep${bl.arsivde ? '' : ' yok'}">${bl.no}. ${esc(bl.ad || '')}${bl.sure_dk ? ` <span class="m">· ${dakika(bl.sure_dk)}</span>` : ''}${ADMIN && d ? `<div class="tech">${esc(teknik(d))}</div>` : ''}</div>`; }).join('')}
    </details>`;
  }).join('');
  const tg = (e.telegram_ogeleri || []).filter(t => !t.silindi).sort((a, b) => (a.sezon_no || 0) - (b.sezon_no || 0) || (a.bolum_no || 0) - (b.bolum_no || 0));
  const filmDosyasi = dosyalar.filter(d => !d.ekstra);
  ana.innerHTML = `
    <div class="kapak" style="background-image:url('${resim(e.kapak_yolu, 'w1280')}')"></div>
    <div class="dd"><div>
      <div class="dh"><div class="po${izlendi ? '" style="box-shadow:0 0 0 2.5px var(--gr)' : ''}">${posterHtml(e, 'w500')}${rozetler(e.konumlar, e.telegramda)}</div>
        <div><a class="geri" href="#/">← Geri</a><h2>${esc(e.baslik)}</h2>
          <div class="m">${e.ozgun_baslik && !e.baslik.includes(e.ozgun_baslik) ? 'Orijinal ad: ' + esc(e.ozgun_baslik) + ' · ' : ''}${e.tr_baslik && e.tr_baslik != e.baslik && e.tr_baslik != e.ozgun_baslik ? 'Türkçe adı: ' + esc(e.tr_baslik) + ' · ' : ''}${yilYazi(e)}</div>
          <div><span class="tag">${esc(katAdi(e.kategori_id))}${e.yerli != null ? ' · ' + (e.yerli ? 'Yerli' : 'Yabancı') : ''}</span>${(e.turler || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}${(b.platformlar || []).map(t => `<span class="tag pl">${esc(t)}</span>`).join('')}${e.kisa ? '<span class="tag">Kısa film</span>' : ''}${sesEtiketleri(e)}${izlendi ? '<span class="tag g" title="İzlendi">✓</span>' : ''}</div>
          <div class="puan">${e.tmdb_puan ? `★ ${e.tmdb_puan} <span class="m">TMDB</span>` : ''} ${e.imdb_puan ? `&nbsp;★ ${e.imdb_puan} <span class="m">IMDb</span>` : ''}${b.sure_dk ? ` <span class="m">&nbsp;· ${e.yapi == 'dizi' ? 'bölüm ' : ''}${dakika(b.sure_dk)}</span>` : ''}</div>
          ${baglantilar(e)}</div></div>
      ${e.ozet ? `<div class="sh">Özet</div><p class="ozet">${esc(e.ozet)}${e.ozet_dil == 'en' ? ' <span class="m">(Türkçe özet yok)</span>' : ''}</p>` : ''}
      ${e.oduller ? `<div class="sh">Ödüller ve adaylıklar</div><p class="ozet">${esc(e.oduller)}</p>` : ''}
      ${sezonHtml ? `<div class="sh">Sezonlar</div>${sezonHtml}` : ''}
      ${tg.length ? `<div class="sh">Telegram videoları (${tg.length})</div>${v2Baglantilari(tg)}<div class="pn">${tg.slice(0, 30).map(t => `<div class="fl"><span class="fn">${esc(tgAdi(t))}</span></div>`).join('')}${tg.length > 30 ? `<div class="m" style="margin-top:6px">… ve ${tg.length - 30} video daha</div>` : ''}</div>` : ''}
      ${kisiSerit('Oyuncular', e.oyuncular)}
      ${kisiSerit('Kamera arkası', e.ekip)}
    </div>
    <div><div class="pn bilgi-kutu"><h3>Bilgiler</h3>
      ${[['Durum', b.durum], ['Yayıncı', (b.yayinci || []).join(', ')], ['Yapımcı', (b.yapimci || []).slice(0, 2).join(', ')], ['Orijinal dil', dilAdi(b.orijinal_dil)], ['Ülke', (b.ulkeler || []).map(ulkeAdi).join(', ')], ['Ses', (e.ses_dilleri || []).map(dilAdi).join(', ')], ['Altyazı', (e.altyazi_dilleri || []).map(dilAdi).join(', ')],
         ['Sezon / bölüm', b.sezon_sayisi ? `${b.sezon_sayisi} / ${b.bolum_sayisi || '?'}` : ''], [e.yapi == 'dizi' ? 'Bölüm süresi' : 'Süre', b.sure_dk ? dakika(b.sure_dk) + (e.yapi == 'dizi' ? ' (ortalama)' : '') : ''], ['Seri', b.koleksiyon], ['Platform', (b.platformlar || []).join(', ')], ['Geliştirici', (b.gelistirici || []).join(', ')],
         ['Yayıncı', (b.oyun_yayinci || []).join(', ')], ['Eleştirmen puanı', b.elestirmen_puani ? b.elestirmen_puani + ' / 100' : ''],
         ['IGDB puanı', b.igdb_puan ? `${b.igdb_puan} / 100${b.igdb_oy ? ` (${sayi(b.igdb_oy)} oy)` : ''}` : ''], ['Tema', (b.temalar || []).join(', ')], ['Oyun modu', (b.oyun_modlari || []).join(', ')]]
         .filter(r => r[1]).map(r => `<div class="fl"><span>${r[0]}</span><span>${esc(r[1])}</span></div>`).join('')}</div>
      ${ADMIN ? adminKutusu(e, dosyalar, filmDosyasi, teknik) : ''}
    </div></div>`;
}
// ─── Kitap detayı (sesli ve PDF) ───
// bilgiler.kitap: { yazar, seslendiren[], cevirmen, seri, cilt, yayinevi, yil, dil, isbn, isbn_tur: 'sesli'|'basili', metin: 'tam'|'kisaltilmis'|'ozet', sure_sn, bicim, sayfa }
function kitapDetay(e, k, kayitlar = []) {
  const sesli = KAT.find(x => x.id == e.kategori_id)?.slug != 'pdf-kitap';
  const tg = (e.telegram_ogeleri || []).filter(t => !t.silindi);
  // Hepsi numaralı ve numaralar tekse kitabın bölümleridir; değilse aynı kitabın ayrı kayıtlarıdır, süreleri toplanmaz
  const parcali = tg.length > 1 && tg.every(t => t.bolum_no != null) && new Set(tg.map(t => t.bolum_no)).size == tg.length;
  tg.sort((a, b) => (parcali ? 0 : (a.surum || '').localeCompare(b.surum || '', 'tr')) || (a.bolum_no || 0) - (b.bolum_no || 0));
  const toplam = alan => parcali || tg.length == 1 ? tg.reduce((t, x) => t + (x[alan] || 0), 0) : 0;
  const seslendiren = (k.seslendiren || []).join(', ');
  const adi = t => (ADMIN && t.dosya_adi) || [t.bolum_no != null ? `${t.bolum_no}. ${sesli ? 'bölüm' : 'cilt'}` : '', t.surum].filter(Boolean).join(' · ') || (sesli ? 'Tek parça kayıt' : 'Dosya');
  // Yalnız yöneticide dolu: tek kayıtta düğme üstte, çok kayıtta her satırın yanında durur
  const gizli = (t, yazi) => kayitlar.filter(r => r.oge_id == t.id && r.depolar?.kimlik && !V2_KONU.includes(r.depolar.kimlik.slice(4))).map((r, i) => `<a class="gizli-dg" href="https://t.me/c/${r.depolar.kimlik.slice(4)}/${Number(r.konu_id)}/${Number(r.mesaj_id)}" target="_blank" rel="noopener">${yazi}${i ? ` (${i + 1})` : ''} ↗</a>`).join('');
  const gizliUst = tg.length == 1 ? gizli(tg[0], "GİZLİ'de aç") : '';
  const ara = ad => `<button class="ara-bag" data-ara="${esc(ad)}" title="${esc(ad)} için ara">${esc(ad)}</button>`;
  const basili = sesli && k.isbn_tur == 'basili' ? ' (basılı)' : '';   // yayınevi ve yıl kaydın değil, kitabın basılı baskısının
  const kunye = [['Yazar', k.yazar && k.yazar.split(', ').map(ara).join(', ')], ['Seslendiren', (k.seslendiren || []).map(ara).join(', ')], ['Çevirmen', esc(k.cevirmen)],
    ['Seri', k.seri && ara(k.seri) + (k.cilt ? ` · ${esc(k.cilt)}. kitap` : '')], [`Yayınevi${basili}`, esc(k.yayinevi)], [`Yayın yılı${basili}`, esc(k.yil)], ['Dil', esc(dilAdi(k.dil))],
    ['ISBN', k.isbn && `<button class="ara-bag cp-isbn" data-cp="${esc(k.isbn)}" title="Kopyala">${esc(k.isbn)}</button>${k.isbn_tur ? `<br><span class="m">${k.isbn_tur == 'sesli' ? 'sesli baskı' : 'basılı baskı'}</span>` : ''}`],
    ['Metin', { tam: 'Tam metin', kisaltilmis: 'Kısaltılmış', ozet: 'Özet' }[k.metin]], ['Sayfa', k.sayfa && sayi(k.sayfa)],
    [parcali ? 'Bölüm' : 'Kayıt', tg.length > 1 ? sayi(tg.length) : ''], ['Süre', toplam('sure_sn') ? sure(toplam('sure_sn')) : ''], ['Boyut', toplam('boyut') ? boyut(toplam('boyut')) : ''], ['Biçim', esc(k.bicim)]].filter(r => r[1]);
  const p = resim(e.poster_yolu);
  return `<div class="kapak kitap"${p ? ` style="background-image:url('${esc(p)}')"` : ''}></div>
    <div class="dd"><div>
      <div class="dh"><div class="po">${posterHtml(e)}${rozetler([], e.telegramda)}</div>
        <div><a class="geri" href="#/">← Geri</a><h2>${esc(e.baslik)}</h2>
          ${k.yazar ? `<div class="kyz">${k.yazar.split(', ').map(ara).join(', ')}</div>` : ''}
          ${seslendiren ? `<div class="m">Seslendiren: ${esc(seslendiren)}</div>` : ''}
          <div><span class="tag">${esc(katAdi(e.kategori_id))}</span>${METIN[k.metin] ? `<span class="tag">${METIN[k.metin]}</span>` : ''}${toplam('sure_sn') ? `<span class="tag">${sure(toplam('sure_sn'))}</span>` : ''}</div></div></div>
      ${e.ozet ? `<div class="sh">Tanıtım</div><p class="ozet">${esc(e.ozet)}</p>` : ''}
      ${tg.length ? `<div class="sh">${sesli ? 'Ses kayıtları' : 'Dosyalar'} (${tg.length})</div>${gizliUst && `<div class="baglar" style="margin-bottom:10px">${gizliUst}</div>`}${v2Baglantilari(tg)}
      <div class="pn kayit">${tg.map(t => `<div class="fl"><span>${esc(adi(t))}</span><span>${[t.sure_sn ? sure(t.sure_sn) : '', t.boyut ? boyut(t.boyut) : ''].filter(Boolean).join(' · ')}${tg.length > 1 ? gizli(t, 'GİZLİ') : ''}</span></div>`).join('')}</div>` : ''}
    </div>
    <div><div class="pn bilgi-kutu"><h3>Künye</h3>${kunye.map(r => `<div class="fl"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}</div></div></div>`;
}
// ─── Çizgi roman detayı ───
// bilgiler.kitap: { yazar, yayinevi, yil, sayi_adedi, alt_seriler[] }; ögede sezon_no = alt_seriler içindeki sıra (1'den), bolum_no = sayı, surum = sayının adı
// Sunucu bir istekte en çok 1000 satır verir; 2.000 sayıyı geçen seriler bu yüzden sayfa sayfa okunur
async function hepsi(sorgu, sira) {
  const l = [];
  for (let n = 0; ; n += 1000) {
    const { data, error } = await sira.reduce((q, s) => q.order(s), sorgu()).range(n, n + 999);
    if (error) throw error;
    l.push(...data);
    if (data.length < 1000) return l;
  }
}
const cizgiOgeleri = id => Promise.all([
  hepsi(() => sb.from('telegram_ogeleri').select(ADMIN ? '*' : TG_ACIK).eq('eser_id', id).eq('silindi', false), ['id']),
  ADMIN ? hepsi(() => sb.from('telegram_kayitlari').select('oge_id,konu_id,mesaj_id,depolar(kimlik),telegram_ogeleri!inner(eser_id)').eq('telegram_ogeleri.eser_id', id), ['mesaj_id', 'depo_id']) : [],
]);
function cizgiDetay(e, k, ogeler, kayitlar) {
  const bag = new Map();
  for (const r of kayitlar) if (r.depolar?.kimlik && !V2_KONU.includes(r.depolar.kimlik.slice(4))) {
    const l = bag.get(r.oge_id) || []; l.push(r); bag.set(r.oge_id, l);
  }
  const v2 = t => t.v2_konu_id ? `<a class="gizli-dg" href="${V2_KONU}${Number(t.v2_konu_id)}${t.v2_mesaj_id ? '/' + Number(t.v2_mesaj_id) : ''}" target="_blank" rel="noopener">Arşiv v2 ↗</a>` : '';
  const gizli = (t, yazi) => (bag.get(t.id) || []).map((r, i) => `<a class="gizli-dg" href="https://t.me/c/${r.depolar.kimlik.slice(4)}/${Number(r.konu_id)}/${Number(r.mesaj_id)}" target="_blank" rel="noopener">${i ? `Kopya ${i}` : yazi} ↗</a>`).join('');
  const bolumler = new Map();
  for (const t of ogeler) { const n = t.sezon_no || 0; if (!bolumler.has(n)) bolumler.set(n, []); bolumler.get(n).push(t); }
  const sirali = [...bolumler].sort((a, b) => a[0] - b[0]);
  const no = t => t.bolum_no ?? Infinity;
  for (const [, l] of sirali) l.sort((a, b) => (no(a) == no(b) ? 0 : no(a) - no(b)) || (a.surum || '').localeCompare(b.surum || '', 'tr', { numeric: true }));
  const satirlar = l => `<div class="pn kayit">${l.map(t => `<div class="fl"><span>${t.bolum_no != null ? `<b>${t.bolum_no}</b>` : ''}${esc(t.surum || (t.bolum_no == null ? 'Sayı numarası yok' : ''))}${ADMIN && t.dosya_adi ? `<small>${esc(t.dosya_adi)}</small>` : ''}</span><span>${t.boyut ? boyut(t.boyut) : ''}${v2(t)}${gizli(t, 'GİZLİ')}</span></div>`).join('')}</div>`;
  const tek = ogeler.length == 1, top = ogeler.reduce((t, x) => t + (x.boyut || 0), 0);
  const ara = ad => `<button class="ara-bag" data-ara="${esc(ad)}" title="${esc(ad)} için ara">${esc(ad)}</button>`;
  const yazar = k.yazar && k.yazar.split(', ').map(ara).join(', ');
  const kunye = [['Yazar / çizer', yazar], ['Yayınevi', esc(k.yayinevi)], ['Yıl', esc(k.yil)], ['Sayı', tek ? '' : sayi(ogeler.length)], ['Bölüm', sirali.length > 1 ? sayi(sirali.length) : ''], ['Toplam boyut', top ? boyut(top) : '']].filter(r => r[1]);
  const p = resim(e.poster_yolu);
  return `<div class="kapak kitap"${p ? ` style="background-image:url('${esc(p)}')"` : ''}></div>
    <div class="dd"><div>
      <div class="dh"><div class="po">${posterHtml(e)}${rozetler([], e.telegramda)}</div>
        <div><a class="geri" href="#/">← Geri</a><h2>${esc(e.baslik)}</h2>${yazar ? `<div class="kyz">${yazar}</div>` : ''}
          <div><span class="tag">${esc(katAdi(e.kategori_id))}</span>${tek ? '' : `<span class="tag">${sayi(ogeler.length)} sayı</span>`}</div></div></div>
      ${e.ozet ? `<div class="sh">Tanıtım</div><p class="ozet">${esc(e.ozet)}</p>` : ''}
      <div class="sh">${tek ? 'Dosya' : `Sayılar (${sayi(ogeler.length)})`}</div>${tek && bag.size ? `<div class="baglar" style="margin-bottom:10px">${gizli(ogeler[0], "GİZLİ'de aç")}</div>` : ''}${tek ? v2Baglantilari(ogeler) : ogeler.some(t => t.v2_konu_id) ? '<div class="m" style="margin-bottom:8px">Arşiv v2 bağlantıları yalnızca grubun üyelerinde açılır.</div>' : ''}
      ${tek ? `<div class="pn kayit"><div class="fl"><span>${esc((ADMIN && ogeler[0].dosya_adi) || ogeler[0].surum || e.baslik)}</span><span>${ogeler[0].boyut ? boyut(ogeler[0].boyut) : ''}</span></div></div>`
        : sirali.length == 1 ? satirlar(sirali[0][1])
        : sirali.map(([n, l], i) => `<details class="sea cizgi"${i ? '' : ' open'}><summary><b>${esc(n ? k.alt_seriler?.[n - 1] || `Bölüm ${n}` : 'Ana seri')}</b><span class="m">${sayi(l.length)} sayı</span></summary>${satirlar(l)}</details>`).join('')}
    </div>
    <div><div class="pn bilgi-kutu"><h3>Künye</h3>${kunye.map(r => `<div class="fl"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}</div></div></div>`;
}
// Herkese açık ses/altyazı özeti (codec vb. teknik ayrıntı yok)
function sesEtiketleri(e) {
  const o = e.ses_ozet || [];
  const l = [];
  if (!e.yerli && (o.includes('dual') || o.includes('tr_ses') || o.includes('tr_ses_harici'))) l.push('Türkçe ses');
  if (o.includes('tr_altyazi')) l.push('Türkçe altyazı');
  return l.map(a => `<span class="tag ses">${a}</span>`).join('');
}
const dakika = dk => dk >= 60 ? `${Math.floor(dk / 60)} sa${dk % 60 ? ' ' + (dk % 60) + ' dk' : ''}` : `${dk} dk`;
function kisiSerit(baslik, kisiler) {
  if (!kisiler?.length) return '';
  return `<div class="sh">${baslik}</div><div class="kisiler">${kisiler.map(o => `<div class="kisi">
    <div class="kf">${o.foto ? `<img src="${resim(o.foto, 'w185')}" alt="" loading="lazy">` : `<span>${esc((o.ad || '?').split(' ').map(x => x[0]).slice(0, 2).join(''))}</span>`}</div>
    <div class="ka"><b>${esc(o.ad)}</b><small>${esc(o.rol || '')}</small></div></div>`).join('')}</div>`;
}
function baglantilar(e) {
  const ad = encodeURIComponent(e.ozgun_baslik || e.baslik);
  const l = [
    e.tmdb_id && ['TMDB', `https://www.themoviedb.org/${e.tmdb_tip}/${e.tmdb_id}`],
    e.imdb_id && ['IMDb', `https://www.imdb.com/title/${e.imdb_id}/`],
    e.tmdb_id && e.tmdb_tip == 'movie' && ['Letterboxd', `https://letterboxd.com/tmdb/${e.tmdb_id}/`],
    (e.tmdb_id || e.imdb_id) && ['Rotten Tomatoes', `https://www.rottentomatoes.com/search?search=${ad}`],
    e.bilgiler?.igdb_url && ['IGDB', e.bilgiler.igdb_url],
    e.bilgiler?.steam_appid && ['Steam', `https://store.steampowered.com/app/${e.bilgiler.steam_appid}/`],
  ].filter(Boolean);
  return l.length ? `<div class="baglar">${l.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${a} ↗</a>`).join('')}</div>` : '';
}
function adminKutusu(e, dosyalar, asil, teknik) {
  if (!dosyalar.length) return '';
  const top = dosyalar.reduce((t, d) => t + (d.boyut || 0), 0);
  const ilk = asil[0] || dosyalar[0];
  const tamYol = d => (d.depolar?.ayarlar?.kok || d.depolar?.son_harf || '') + '\\' + d.yol;  // Drive'da kök "I:\Drive'ım", disklerde "E:"
  return `<div class="pn" style="margin-top:12px"><h3>Teknik (admin)</h3>
    <div class="fl"><span>Dosya</span><span>${dosyalar.length}${dosyalar.length != asil.length ? ` (${dosyalar.length - asil.length} ekstra)` : ''}</span></div>
    <div class="fl"><span>Toplam boyut</span><span>${boyut(top)}</span></div>
    ${ilk ? `<div class="fl"><span>Video</span><span class="tech">${esc(teknik(ilk))}</span></div>
    <div class="fl"><span>Süre</span><span>${sure(ilk.sure_sn)}</span></div>
    <div class="fl"><span>Altyazı</span><span>${esc((ilk.altyazi || []).map(a => (a.dil || '?').toUpperCase() + (a.gomulu ? '' : ' (srt)')).join(', ') || '–')}</span></div>` : ''}
    ${[...new Set(dosyalar.map(d => d.depolar?.ad))].map(ad => { const d = dosyalar.find(x => x.depolar?.ad == ad);
      return `<div style="margin-top:10px"><div class="m" style="margin-bottom:4px"><svg width="13" height="13"><use href="#${d.depolar?.tip}"/></svg> ${esc(ad)} · son harf ${esc(d.depolar?.son_harf || '?')}</div>
        <button class="cp" data-cp="${esc(tamYol(d))}">${esc(tamYol(d))}</button>
        <a class="btn g ac-ac" href="archviess://ac/?yol=${encodeURIComponent(tamYol(d))}" title="Bu bilgisayarda Dosya Gezgini'nde göster (bir kez kurulum gerekir)">📂 Dosya gezgininde aç</a>
        ${d.depolar?.tip === 'drive' && d.drive_id ? `<a class="btn g ac-ac" target="_blank" rel="noopener" href="https://drive.google.com/file/d/${encodeURIComponent(d.drive_id)}/view" title="Dosyayı Drive'da doğrudan aç (dosyaya erişimi olan Google hesabıyla)">☁ Drive'da aç</a>` : ''}
        ${d.depolar?.tip === 'drive' && !d.drive_id ? `<a class="btn g ac-ac" target="_blank" rel="noopener" href="https://drive.google.com/drive/search?q=${encodeURIComponent(String(d.yol).split(/[\\/]/).pop())}" title="Drive'da dosya adıyla ara (tarayıcında Drive hesabı açık olmalı)">☁ Drive'da ara</a>` : ''}</div>`; }).join('')}
    <div class="m" style="margin-top:6px">Yol: tıkla, panoya kopyalanır. Dosya Gezgini düğmesi sadece diski ya da Drive'ı takılı olan kendi bilgisayarında çalışır.</div></div>`;
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-ara]');
  if (a) { Object.assign(durum, { sekme: 'tg', kat: null, q: a.dataset.ara, yerli: null, f: {} }); araKutusu.value = durum.q; kaydet(); location.hash = '#/'; return; }
  const c = e.target.closest('.cp,.cp-isbn'); if (!c) return;
  navigator.clipboard?.writeText(c.dataset.cp); const o = c.textContent; c.classList.add('done'); c.textContent = '✓ Kopyalandı';
  setTimeout(() => { c.classList.remove('done'); c.textContent = o; }, 1400);
});

// ─── İstatistik ───
async function istatistik() {
  ana.innerHTML = `<nav class="tabs"><a class="tab" href="#/" style="text-decoration:none">← Liste</a><button class="tab on">İstatistik</button></nav><main><div class="yukleniyor">Hesaplanıyor…</div></main>`;
  const { data, error } = await sb.rpc('istatistik');
  if (error) { $('main', ana).innerHTML = '<p class="bos">İstatistik henüz hazır değil.</p>'; return; }
  const bar = (rows, cls = '') => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.map(r => `<div class="stat"><span title="${esc(r[0])}">${esc(r[0])}</span><div class="bw"><i class="${cls}" style="width:${Math.max(2, r[1] / mx * 100)}%"></i></div><b>${sayi(r[1])}</b></div>`).join(''); };
  const ad = (p, a) => p.tip == 'dil' ? dilAdi(a) : p.tip == 'ulke' ? ulkeAdi(a) : a;
  const liste = rows => `<ol class="enl">${rows.map(([a, puan, id]) => `<li><a href="#/eser/${id}">${esc(a)}</a><b>${Number(puan).toFixed(1)}</b></li>`).join('')}</ol>`;
  const panel = p => `<div class="pn"><h3>${esc(p.baslik)}</h3>${p.tip == 'liste' ? liste(p.satirlar) : bar(p.satirlar.map(r => [ad(p, r[0]), r[1]]), p.renk)}</div>`;
  const genel = data.filter(p => p.tip != 'liste'), enIyi = data.filter(p => p.tip == 'liste');
  $('main', ana).innerHTML = `<div class="sg">${genel.map(panel).join('')}</div>${enIyi.length ? `<h2 class="sb">En yüksek puanlılar</h2><div class="sg">${enIyi.map(p => panel({ ...p, baslik: p.baslik.replace(/^En yüksek puanlı: /, '') })).join('')}</div>` : ''}`;
}

// ─── Yönlendirme ───
async function yonlendir() {
  $('.panel')?.remove();
  const h = location.hash;
  const m = h.match(/^#\/eser\/(\d+)/);
  if (m) return detay(+m[1]);
  document.title = 'ARCHVIESS Arşiv';
  if (h == '#/istatistik') return istatistik();
  if (h == '#/istek') { const { istekSayfasi } = await import('./istek.js'); return istekSayfasi(ana, { admin: ADMIN }); }
  listeIskelet();
}

(async () => {
  const [{ data: k }, { data: s }] = await Promise.all([sb.from('kategoriler').select('*').order('sira'), sb.auth.getSession()]);
  KAT = k || [];
  if (s?.session) { const { data } = await sb.rpc('is_admin'); ADMIN = !!data; }
  window.addEventListener('hashchange', yonlendir);
  yonlendir();
})();
