// ARCHVIESS Arşiv: yönetim paneli (/yonetim). Herkese açık sayfada bağlantısı yoktur.
import { sb, $, $$, esc, resim, sayi, boyut, sure, sade, aramaDeseni, ustCubuk, posterHtml, gosterimAdi } from '../ortak.js';

// Panel başka bir sitenin içine (iframe) gömülürse hiçbir şey gösterme (GitHub Pages X-Frame-Options gönderemiyor)
if (window.top !== window.self) {
  document.documentElement.replaceChildren();
  throw new Error('Panel başka bir sayfanın içinde açılamaz.');
}

const ust = ustCubuk({ arama: false, rastgele: false, admin: true });
const ana = document.createElement('div');
document.body.append(ana);

let KAT = [];
let TMDB_ANAHTAR = '';
let OMDB_ANAHTAR = '';
const katAdi = id => KAT.find(k => k.id == id)?.ad || '';
const katId = slug => KAT.find(k => k.slug == slug)?.id;

function bildir(yazi, hata = false) {
  const b = document.createElement('div');
  b.className = 'bildirim' + (hata ? ' uyari' : '');
  b.textContent = yazi;
  document.body.append(b);
  setTimeout(() => b.remove(), hata ? 5000 : 2200);
}
const hataVarsa = (r, ne) => { if (r.error) { bildir(`${ne}: ${r.error.message}`, true); throw r.error; } return r.data; };

// ─── TMDB (tarayıcıdan, anahtar admin_ayarlari tablosunda) ───
async function tmdb(yol, params = {}) {
  if (!TMDB_ANAHTAR) throw new Error('TMDB anahtarı yok (Ayarlar sekmesinden girin)');
  const u = new URL('https://api.themoviedb.org/3' + yol);
  u.search = new URLSearchParams({ api_key: TMDB_ANAHTAR, language: 'tr-TR', ...params });
  const r = await fetch(u);
  if (!r.ok) throw new Error('TMDB ' + r.status);
  return r.json();
}
async function tmdbAra(ad, tip = 'multi', yil) {
  // TMDB bağlantısı veya "tv 196463" / "movie 123" yapıştırıldıysa doğrudan o kaydı getir
  // IMDb bağlantısı/kimliği: önce TMDB'de karşılığını ara, yoksa OMDb (IMDb verisi)
  const im = ad.match(/\b(tt\d{6,10})\b/);
  if (im) {
    const f = await tmdb(`/find/${im[1]}`, { external_source: 'imdb_id' });
    const r = [...(f.movie_results || []).map(x => ({ ...x, media_type: 'movie' })), ...(f.tv_results || []).map(x => ({ ...x, media_type: 'tv' }))];
    if (r.length) return r.map(x => ({ tip: x.media_type, id: x.id, ad: x.title || x.name, ozgun: x.original_title || x.original_name, yil: (x.release_date || x.first_air_date || '').slice(0, 4), poster: x.poster_path }));
    const o = await omdb({ i: im[1] });
    return [{ tip: 'imdb', id: o.imdbID, ad: o.Title, yil: (o.Year || '').slice(0, 4), poster: o.Poster && o.Poster != 'N/A' ? o.Poster : null }];
  }
  const l = ad.match(/themoviedb\.org\/(movie|tv)\/(\d+)/) || ad.match(/^\s*(movie|tv|film|dizi)[\s:/-]+(\d+)\s*$/i);
  if (l) {
    const t = { film: 'movie', dizi: 'tv' }[l[1].toLowerCase()] || l[1].toLowerCase();
    const x = await tmdb(`/${t}/${l[2]}`);
    return [{ tip: t, id: x.id, ad: x.title || x.name, ozgun: x.original_title || x.original_name, yil: (x.release_date || x.first_air_date || '').slice(0, 4), poster: x.poster_path }];
  }
  const p = { query: ad, include_adult: 'false' };
  if (yil && tip == 'movie') p.year = yil;
  if (yil && tip == 'tv') p.first_air_date_year = yil;
  let r = (await tmdb('/search/' + tip, p)).results || [];
  if (!r.length && yil) r = (await tmdb('/search/' + tip, { query: ad, include_adult: 'false' })).results || [];
  return r.filter(x => tip != 'multi' || x.media_type == 'movie' || x.media_type == 'tv')
    .map(x => ({ tip: x.media_type || tip, id: x.id, ad: x.title || x.name, ozgun: x.original_title || x.original_name, yil: (x.release_date || x.first_air_date || '').slice(0, 4), poster: x.poster_path }));
}
async function omdb(params) {
  if (!OMDB_ANAHTAR) throw new Error('OMDb anahtarı yok (Ayarlar sekmesinden girin)');
  const u = new URL('https://www.omdbapi.com/');
  u.search = new URLSearchParams({ apikey: OMDB_ANAHTAR, plot: 'full', ...params });
  const r = await fetch(u);
  const j = await r.json();
  if (j.Response == 'False') throw new Error('OMDb: ' + (j.Error || 'bulunamadı'));
  return j;
}
const TUR_TR = { Documentary: 'Belgesel', Animation: 'Animasyon', Drama: 'Dram', Comedy: 'Komedi', History: 'Tarih', Biography: 'Biyografi', Adventure: 'Macera', Action: 'Aksiyon', Family: 'Aile', Music: 'Müzik', Musical: 'Müzikal', Sport: 'Spor', War: 'Savaş', Crime: 'Suç', Fantasy: 'Fantastik', 'Sci-Fi': 'Bilim-Kurgu', Thriller: 'Gerilim', Mystery: 'Gizem', Romance: 'Romantik', Horror: 'Korku', News: 'Haber', Short: 'Kısa', Western: 'Western', 'Reality-TV': 'Gerçeklik' };
const DIL_KOD = { Turkish: 'tr', English: 'en', French: 'fr', German: 'de', Spanish: 'es', Italian: 'it', Japanese: 'ja', Korean: 'ko', Russian: 'ru', Arabic: 'ar', Persian: 'fa', Kurdish: 'ku', Greek: 'el', Portuguese: 'pt', Dutch: 'nl', Chinese: 'zh', Mandarin: 'zh', Hindi: 'hi', Azerbaijani: 'az', Kazakh: 'kk', Uzbek: 'uz', Pashto: 'ps', Swedish: 'sv', Danish: 'da', Norwegian: 'no', Polish: 'pl' };
const liste = v => v && v != 'N/A' ? v.split(',').map(x => x.trim()).filter(Boolean) : [];
// TMDB'de olmayan içeriği IMDb (OMDb) verisiyle doldur
async function eseriImdbIleEsle(eserId, imdbId) {
  const o = await omdb({ i: imdbId });
  const { data: e } = await sb.from('eserler').select('yerli,yapi,bilgiler').eq('id', eserId).single();
  const dil = DIL_KOD[liste(o.Language)[0]] || null;
  const dk = parseInt(o.Runtime) || null;
  const bilgiler = { ...(e.bilgiler || {}), kaynak: 'imdb', orijinal_dil: dil, ulkeler: liste(o.Country), sure_dk: dk, sure_kaynak: dk ? 'imdb' : undefined };
  for (const k in bilgiler) if (bilgiler[k] == null || (Array.isArray(bilgiler[k]) && !bilgiler[k].length)) delete bilgiler[k];
  const yon = liste(o.Director).map(ad => ({ ad, foto: null, rol: 'Yönetmen' }));
  const yaz = liste(o.Writer).filter(ad => !liste(o.Director).includes(ad)).map(ad => ({ ad, foto: null, rol: 'Senarist' }));
  hataVarsa(await sb.from('eserler').update({
    tmdb_id: null, tmdb_tip: null, imdb_id: o.imdbID, baslik: o.Title, ozgun_baslik: o.Title,
    yil: parseInt(o.Year) || null, ozet: o.Plot && o.Plot != 'N/A' ? o.Plot : null, ozet_dil: o.Plot && o.Plot != 'N/A' ? 'en' : null,
    poster_yolu: o.Poster && o.Poster != 'N/A' ? o.Poster : null, turler: liste(o.Genre).map(g => TUR_TR[g] || g),
    imdb_puan: parseFloat(o.imdbRating) || null, imdb_oy: parseInt((o.imdbVotes || '').replace(/,/g, '')) || null,
    oduller: o.Awards && o.Awards != 'N/A' ? o.Awards : null, yapi: o.Type == 'series' ? 'dizi' : e.yapi == 'dizi' ? 'film' : e.yapi,
    bilgiler, oyuncular: liste(o.Actors).map(ad => ({ ad, foto: null, rol: '' })), ekip: [...yon, ...yaz],
    eslesme: 'elle', eslesme_guveni: 1,
  }).eq('id', eserId), 'Kaydedilemedi');
  hataVarsa(await sb.from('klasor_eslesmeleri').update({ elle: true, guven: 1 }).eq('eser_id', eserId), 'Klasör eşleşmesi');
  await sb.rpc('admin_ozet_guncelle');
}
const DURUM_TR = { 'Returning Series': 'Devam ediyor', Ended: 'Bitti', Canceled: 'İptal edildi', 'In Production': 'Yapımda', Released: 'Yayınlandı', Planned: 'Planlandı', 'Post Production': 'Post prodüksiyon' };
async function tmdbDetay(tip, id) {
  const d = await tmdb(`/${tip}/${id}`, { append_to_response: 'credits,external_ids,translations,alternative_titles' + (tip == 'movie' ? ',release_dates' : '') });
  if (!d.overview) { try { d._ozet_en = (await tmdb(`/${tip}/${id}`, { language: 'en-US' })).overview; } catch { } }
  try { d._posterler = (await tmdb(`/${tip}/${id}/images`, { include_image_language: [...new Set([d.original_language || 'en', 'en', 'null', 'tr'])].join(',') })).posters || []; } catch { d._posterler = []; }
  return d;
}
// Tarayıcıdaki poster_sec / ekip_listesi ile aynı kurallar
function posterSec(d, yerli) {
  const dil = d.original_language;
  if (dil == 'tr' || yerli) return d.poster_path;
  for (const h of [dil, 'en', null]) {
    const u = (d._posterler || []).filter(p => (p.iso_639_1 ?? null) == h);
    if (u.length) return u.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0) || (b.vote_count || 0) - (a.vote_count || 0))[0].file_path;
  }
  return d.poster_path;
}
const EKIP = { Director: 'Yönetmen', Creator: 'Yaratıcı', Screenplay: 'Senaryo', Writer: 'Senarist', Story: 'Hikâye', Novel: 'Roman', Characters: 'Karakterler', Producer: 'Yapımcı', 'Executive Producer': 'Yönetici yapımcı', 'Director of Photography': 'Görüntü yönetmeni', 'Original Music Composer': 'Müzik', Music: 'Müzik', Editor: 'Kurgu' };
function ekipListesi(d) {
  const sira = Object.keys(EKIP), k = new Map();
  for (const c of [...(d.created_by || []).map(c => ({ ...c, job: 'Creator' })), ...(d.credits?.crew || [])]) {
    if (!EKIP[c.job] || !c.id) continue;
    const x = k.get(c.id) || { ad: c.name, foto: c.profile_path, g: [], s: 99 };
    if (!x.g.includes(EKIP[c.job])) x.g.push(EKIP[c.job]);
    x.s = Math.min(x.s, sira.indexOf(c.job)); x.foto ||= c.profile_path; k.set(c.id, x);
  }
  let yy = 0;
  return [...k.values()].sort((a, b) => a.s - b.s).filter(x => !(x.g.length == 1 && x.g[0] == 'Yönetici yapımcı' && ++yy > 4))
    .slice(0, 16).map(x => ({ ad: x.ad, foto: x.foto, rol: x.g.join(', ') }));
}
// Filmlerde en erken gösterim yılı (prömiyer/festival/vizyon, IMDb gibi); ana tarihten en fazla 3 yıl geri
function enErkenYil(d, yil) {
  const l = (d.release_dates?.results || []).flatMap(u => u.release_dates || []).filter(r => [1, 2, 3].includes(r.type)).map(r => +(r.release_date || '').slice(0, 4)).filter(Boolean);
  if (!l.length) return yil;
  return yil ? Math.max(Math.min(...l, yil), yil - 3) : Math.min(...l);
}
// Tarayıcıdaki _tmdb_alanlari ile aynı alanlar
function tmdbAlanlari(d, tip, yerli = null) {
  const tarih = d.release_date || d.first_air_date || '';
  const ulkeler = [...new Set([...(d.origin_country || []), ...(d.production_countries || []).map(u => u.iso_3166_1)])].sort();
  let ozet = (d.overview || '').trim(), ozet_dil = 'tr';
  if (!ozet && d._ozet_en) { ozet = d._ozet_en; ozet_dil = 'en'; }
  const bilgiler = {
    durum: DURUM_TR[d.status] || d.status, orijinal_dil: d.original_language, ulkeler,
    sure_dk: d.runtime || (d.episode_run_time || [])[0], yayinci: (d.networks || []).map(n => n.name).slice(0, 3),
    yapimci: (d.production_companies || []).map(n => n.name).slice(0, 3), sezon_sayisi: d.number_of_seasons,
    bolum_sayisi: d.number_of_episodes, koleksiyon: d.belongs_to_collection?.name,
  };
  for (const k in bilgiler) if (!bilgiler[k] || (Array.isArray(bilgiler[k]) && !bilgiler[k].length)) delete bilgiler[k];
  return {
    tmdb_tip: tip, tmdb_id: d.id,
    baslik: gosterimAdi(d, yerli), tr_baslik: d.title || d.name, ozgun_baslik: d.original_title || d.original_name,
    yil: enErkenYil(d, /^\d{4}/.test(tarih) ? +tarih.slice(0, 4) : null),
    yil_bitis: tip == 'tv' && ['Ended', 'Canceled'].includes(d.status) && d.last_air_date ? +d.last_air_date.slice(0, 4) : null,
    ozet: ozet || null, ozet_dil: ozet ? ozet_dil : null,
    poster_yolu: posterSec(d, yerli), kapak_yolu: d.backdrop_path,
    turler: (d.genres || []).map(g => g.name),
    tmdb_puan: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, tmdb_oy: d.vote_count || null,
    imdb_id: d.external_ids?.imdb_id || d.imdb_id || null,
    bilgiler, oyuncular: (d.credits?.cast || []).slice(0, 20).map(o => ({ ad: o.name, rol: o.character, foto: o.profile_path })), ekip: ekipListesi(d),
    _yerli: ulkeler.length ? ulkeler.includes('TR') : null,
  };
}

// Bir eseri seçilen TMDB kaydına bağla (aynı TMDB kaydı başka eserdeyse birleştir)
async function eseriEsle(eserId, tip, tmdbId) {
  const d = await tmdbDetay(tip, tmdbId);
  const a = tmdbAlanlari(d, tip);
  const yerli = a._yerli; delete a._yerli;
  const { data: var_ } = await sb.from('eserler').select('id').eq('tmdb_tip', tip).eq('tmdb_id', tmdbId).neq('id', eserId).maybeSingle();
  let hedef = eserId;
  if (var_) {
    hedef = var_.id;
    hataVarsa(await sb.from('dosyalar').update({ eser_id: hedef }).eq('eser_id', eserId), 'Dosyalar taşınamadı');
    hataVarsa(await sb.from('klasor_eslesmeleri').update({ eser_id: hedef }).eq('eser_id', eserId), 'Klasör eşleşmesi');
    hataVarsa(await sb.from('izlenenler').update({ eser_id: hedef }).eq('eser_id', eserId), 'İzlenenler');
    hataVarsa(await sb.from('eserler').delete().eq('id', eserId), 'Eski kayıt silinemedi');
    hataVarsa(await sb.from('eserler').update({ eslesme: 'elle', eslesme_guveni: 1 }).eq('id', hedef), 'Eser');
  } else {
    const { data: e } = await sb.from('eserler').select('yerli,yapi').eq('id', eserId).single();
    const yapi = tip == 'tv' ? 'dizi' : e.yapi == 'tekil' ? 'tekil' : 'film';
    if (e.yerli) { a.baslik = gosterimAdi(d, true); a.poster_yolu = posterSec(d, true); }
    hataVarsa(await sb.from('eserler').update({ ...a, yapi, yerli: e.yerli ?? yerli, eslesme: 'elle', eslesme_guveni: 1 }).eq('id', eserId), 'Eser güncellenemedi');
    hataVarsa(await sb.from('sezonlar').delete().eq('eser_id', eserId), 'Eski sezonlar');
  }
  hataVarsa(await sb.from('klasor_eslesmeleri').update({ elle: true, guven: 1 }).eq('eser_id', hedef), 'Klasör eşleşmesi');
  if (tip == 'tv') await sezonlariYaz(hedef, d);
  await sb.rpc('admin_ozet_guncelle');
  return hedef;
}
// Bir esere yanlışlıkla bağlanmış klasörü (ve dosyalarını) yeni, eşleşmesi bekleyen bir esere taşı
async function klasoruAyir(eserId, depoId, klasor) {
  const { data: k } = await sb.from('klasor_eslesmeleri').select('ad,yil,yapi').eq('depo_id', depoId).eq('klasor', klasor).single();
  const { data: e } = await sb.from('eserler').select('kategori_id,yapi,yerli').eq('id', eserId).single();
  const yeni = hataVarsa(await sb.from('eserler').insert({
    kategori_id: e.kategori_id, yapi: k.yapi == 'dizi' ? 'dizi' : e.yapi == 'dizi' ? 'film' : e.yapi, yerli: e.yerli,
    baslik: k.ad || klasor.split('\\').pop(), yil: k.yil, eslesme: 'belirsiz', eslesme_guveni: null, arsivde: true,
  }).select('id').single(), 'Yeni eser oluşturulamadı');
  hataVarsa(await sb.from('dosyalar').update({ eser_id: yeni.id }).eq('eser_id', eserId).eq('depo_id', depoId).eq('klasor', klasor), 'Dosyalar taşınamadı');
  // elle: tarayıcı bir sonraki taramada klasörü eski esere geri bağlamasın
  hataVarsa(await sb.from('klasor_eslesmeleri').update({ eser_id: yeni.id, elle: true }).eq('depo_id', depoId).eq('klasor', klasor), 'Klasör eşleşmesi');
  hataVarsa(await sb.rpc('admin_ozet_guncelle'), 'Özet güncellenemedi');
  return yeni.id;
}
async function sezonlariYaz(eserId, d) {
  const { data: dos } = await sb.from('dosyalar').select('sezon_no').eq('eser_id', eserId).not('sezon_no', 'is', null);
  const arsivde = new Set((dos || []).map(x => x.sezon_no));
  for (const s of d.seasons || []) {
    if (!s.season_number) continue;
    const r = hataVarsa(await sb.from('sezonlar').upsert({
      eser_id: eserId, no: s.season_number, ad: s.name, ozet: s.overview || null, poster_yolu: s.poster_path,
      yayin_yili: s.air_date ? +s.air_date.slice(0, 4) : null, bolum_sayisi_tmdb: s.episode_count,
    }, { onConflict: 'eser_id,no' }).select('id').single(), 'Sezon');
    if (arsivde.has(s.season_number)) {
      const b = await tmdb(`/tv/${d.id}/season/${s.season_number}`);
      const satirlar = (b.episodes || []).map(x => ({ sezon_id: r.id, no: x.episode_number, ad: x.name, ozet: x.overview || null, yayin_tarihi: x.air_date || null }));
      if (satirlar.length) hataVarsa(await sb.from('bolumler').upsert(satirlar, { onConflict: 'sezon_id,no' }), 'Bölümler');
    }
  }
}

// ─── Sekmeler ───
const SEKMELER = [['ozet', 'Özet'], ['esles', 'Eşleşmeler'], ['izl', 'İzlediklerim'], ['dosya', 'Dosyalar'], ['ses', 'Ses dili boş'], ['istek', 'İstekler'], ['ozetsiz', 'Özetsiz'], ['kaynak', 'Kaynaklar'], ['ayar', 'Ayarlar']];
function iskelet(aktif) {
  ana.innerHTML = `<nav class="tabs">${SEKMELER.map(([k, a]) => `<a class="tab${k == aktif ? ' on' : ''}" href="#/${k}" style="text-decoration:none">${a}</a>`).join('')}
    <span style="flex:1"></span><a class="tab" href="../" style="text-decoration:none">Siteye git ↗</a><button class="tab cikis">Çıkış</button></nav><main><div class="yukleniyor">Yükleniyor…</div></main>`;
  $('.cikis', ana).onclick = async () => { await sb.auth.signOut(); location.reload(); };
  return $('main', ana);
}

// Özet
async function ozet() {
  const m = iskelet('ozet');
  const r = await sb.rpc('admin_istatistik');
  if (r.error) { m.innerHTML = `<p class="bos">Özet alınamadı: ${esc(r.error.message)}<br>Veritabanı güncellemesi (004) henüz uygulanmamış olabilir.</p>`; return; }
  const s = r.data;
  // [ad, dosya sayısı, toplam boyut] satırları (eski sürümde boyut yok)
  const tablo = (baslik, rows = []) => rows.length ? `<div class="pn"><h3>${baslik}</h3>${rows.map(([a, n, b]) => `<div class="fl"><span>${esc(a)}</span><span>${sayi(n)}${b != null ? ` <span class="m">· ${boyut(b)}</span>` : ''}</span></div>`).join('')}</div>` : '';
  const kutu = (a, b, link) => `<a class="pn" ${link ? `href="#/${link}"` : ''} style="text-decoration:none"><span class="m">${a}</span><b>${b}</b></a>`;
  m.innerHTML = `<div class="ozetler">
      ${kutu('Dosya', sayi(s.dosya), 'dosya')}${kutu('Toplam boyut', boyut(s.boyut), 'dosya')}
      ${kutu('Eşleşme bekleyen', sayi(s.belirsiz), 'esles')}${kutu('Ses dili boş', sayi(s.ses_dili_bos), 'ses')}
      ${kutu('Okunamayan dosya', sayi(s.okuma_hatasi), 'dosya')}</div>
    <div class="sg">${tablo('Çözünürlük', s.cozunurluk)}${tablo('Video codec', s.codec)}${tablo('HDR', s.hdr)}
    <div class="pn"><h3>Depolar</h3>${s.depolar.map(d => `<div class="fl"><span><svg width="13" height="13"><use href="#${d.tip}"/></svg> ${esc(d.ad)}</span><span class="m">${d.tip == 'kutuphane' ? '' : (d.dosya != null ? `${sayi(d.dosya)} dosya · ${boyut(d.boyut)} · ` : '')}${d.son_tarama ? new Date(d.son_tarama).toLocaleString('tr-TR') : '–'}</span></div>`).join('') || '<p class="m">Henüz depo yok.</p>'}</div></div>`;
}

// Eşleşmeler
const es = { filtre: 'bekleyen', q: '', kat: '' };
async function eslesmeler() {
  const m = iskelet('esles');
  m.innerHTML = `<div class="satir" style="margin-bottom:10px">
      <select class="ef"><option value="bekleyen">Bekleyen (belirsiz + bulunamadı)</option><option value="dusuk">Otomatik ama güven düşük</option><option value="elle">Elle düzeltilenler</option><option value="oyun">PC oyunları (IGDB künyesi yok)</option><option value="hepsi">Hepsi</option></select>
      <select class="ek"><option value="">Tüm kategoriler</option>${KAT.filter(k => k.arsivde).map(k => `<option value="${k.id}">${esc(k.ad)}</option>`).join('')}</select>
      <input class="eq giris" type="search" placeholder="Eserde ara…" value="${esc(es.q)}" style="font-size:14px;padding:5px 8px">
    </div><div class="sayac"></div><div class="liste"></div>`;
  $('.ef', m).value = es.filtre; $('.ek', m).value = es.kat;
  const yukle = async () => {
    let q = sb.from('eserler').select('id,baslik,ozgun_baslik,yil,poster_yolu,kategori_id,yapi,yerli,gizli,eslesme,eslesme_guveni,tmdb_id,tmdb_tip,bilgiler,klasor_eslesmeleri(depo_id,klasor,ad,yil,adaylar,guven)', { count: 'exact' });
    if (es.filtre == 'oyun') q = q.eq('kategori_id', katId('pc-oyun')).eq('arsivde', true).filter('bilgiler->>igdb_id', 'is', null);
    if (es.filtre == 'bekleyen') q = q.in('eslesme', ['belirsiz', 'yok']).eq('arsivde', true).neq('kategori_id', katId('pc-oyun'));
    if (es.filtre == 'dusuk') q = q.eq('eslesme', 'otomatik').lt('eslesme_guveni', 0.86);
    if (es.filtre == 'elle') q = q.eq('eslesme', 'elle');
    if (es.kat) q = q.eq('kategori_id', es.kat);
    if (es.q) q = q.ilike('arama', `%${sade(es.q)}%`);
    const { data, count, error } = await q.order('eslesme_guveni', { ascending: true, nullsFirst: true }).order('baslik').limit(100);
    if (error) { $('.liste', m).innerHTML = `<p class="bos">${esc(error.message)}</p>`; return; }
    $('.sayac', m).textContent = `${sayi(count)} eser${count > 100 ? ' (ilk 100 gösteriliyor)' : ''}`;
    $('.liste', m).innerHTML = data.map(es.filtre == 'oyun' ? oyunSatiri : esSatiri).join('') || '<p class="bos">Bekleyen eşleşme yok. 🎉</p>';
  };
  $('.ef', m).onchange = e => { es.filtre = e.target.value; yukle(); };
  $('.ek', m).onchange = e => { es.kat = e.target.value; yukle(); };
  let t; $('.eq', m).oninput = e => { clearTimeout(t); t = setTimeout(() => { es.q = e.target.value.trim(); yukle(); }, 300); };
  m.onclick = async e => {
    const satir = e.target.closest('.es'); if (!satir) return;
    const id = +satir.dataset.id;
    const aday = e.target.closest('.aday');
    try {
      if (aday) {
        satir.style.opacity = .5;
        if (aday.dataset.tip == 'imdb') await eseriImdbIleEsle(id, aday.dataset.tmdb);
        else await eseriEsle(id, aday.dataset.tip, +aday.dataset.tmdb);
        bildir('Eşleşme kaydedildi'); yukle();
      } else if (e.target.closest('.ara-btn')) {
        const inp = $('.tq', satir); const ad = inp.value.trim(); if (!ad) return;
        const link = /themoviedb\.org\/|\btt\d{6,10}\b/.test(ad);
        const yil = link ? null : (ad.match(/\b(19|20)\d{2}\b/) || [])[0];
        const sonuc = await tmdbAra(link ? ad : ad.replace(/\b(19|20)\d{2}\b/, '').trim(), 'multi', yil);
        $('.adaylar', satir).innerHTML = sonuc.slice(0, 12).map(adayHtml).join('') || '<span class="m">Sonuç yok</span>';
      } else if (e.target.closest('.oyun-btn')) {
        const ist = $('.oyun-igdb', satir).value.trim(), kapak = $('.oyun-kapak', satir).value.trim();
        if (!ist && !kapak) return;
        const { data: cur } = await sb.from('eserler').select('bilgiler').eq('id', id).single();
        const upd = {};
        if (ist) upd.bilgiler = { ...(cur.bilgiler || {}), igdb_istek: ist };
        if (/^https?:\/\//.test(kapak)) { upd.poster_yolu = kapak; upd.eslesme = 'elle'; }
        hataVarsa(await sb.from('eserler').update(upd).eq('id', id), 'Kaydedilemedi');
        bildir(ist ? 'Kaydedildi. IGDB künyesi bir sonraki "oyunları güncelle" çalıştırmasında alınır' : 'Kapak güncellendi');
        yukle();
      } else if (e.target.closest('.ayir-btn')) {
        const b = e.target.closest('.ayir-btn');
        await klasoruAyir(id, +b.dataset.depo, b.dataset.klasor);
        bildir('Klasör ayrı esere taşındı, şimdi onun eşleşmesini seçebilirsin'); yukle();
      } else if (e.target.closest('.yok-btn')) {
        hataVarsa(await sb.from('eserler').update({ eslesme: 'elle', eslesme_guveni: null }).eq('id', id), 'Kaydedilemedi');
        hataVarsa(await sb.from('klasor_eslesmeleri').update({ elle: true }).eq('eser_id', id), 'Kaydedilemedi');
        bildir('TMDB\'siz olarak onaylandı'); yukle();
      }
    } catch (err) { satir.style.opacity = 1; bildir(err.message || String(err), true); }
  };
  m.onchange = async e => {
    const satir = e.target.closest('.es'); if (!satir || !e.target.dataset.alan) return;
    const alan = e.target.dataset.alan;
    let deger = e.target.type == 'checkbox' ? e.target.checked : e.target.value;
    if (alan == 'yerli') deger = deger === '' ? null : deger == '1';
    if (alan == 'kategori_id') deger = +deger;
    try { hataVarsa(await sb.from('eserler').update({ [alan]: deger }).eq('id', +satir.dataset.id), 'Kaydedilemedi'); bildir('Kaydedildi'); } catch { }
  };
  m.onkeydown = e => { if (e.key == 'Enter' && e.target.matches('.tq')) e.target.closest('.es').querySelector('.ara-btn').click(); };
  yukle();
}
const adayHtml = a => `<button class="aday" data-tip="${a.tip}" data-tmdb="${a.id}" title="${esc(a.ozgun || a.ad)}">
  <div class="po">${posterHtml({ poster_yolu: a.poster, baslik: a.ad }, 'w154')}</div>
  <div class="t" style="font-size:11px">${esc(a.ad)}</div><div class="m">${esc(a.yil || '?')} · ${a.tip == 'imdb' ? 'IMDb' : a.tip == 'tv' ? 'Dizi' : 'Film'}</div></button>`;
// IGDB künyesi olmayan oyun: IGDB bağlantısı / numara / ad ya da kapak adresi (ör. SteamGridDB) ver
function oyunSatiri(e) {
  const b = e.bilgiler || {};
  return `<div class="es" data-id="${e.id}">
    <a class="po" href="../#/eser/${e.id}" target="_blank">${posterHtml(e, 'w154')}</a>
    <div style="min-width:0">
      <div><b>${esc(e.baslik)}</b> ${e.yil ? `<span class="m">(${e.yil})</span>` : ''} <span class="m">${esc((b.platformlar || []).join(', '))}</span>
        ${b.igdb_istek ? `<span class="durum belirsiz">IGDB isteği bekliyor: ${esc(b.igdb_istek)}</span>` : ''}${b.igdb_istek_sonuc ? `<span class="durum yok">${esc(b.igdb_istek_sonuc)}</span>` : ''}</div>
      <div class="satir"><input class="oyun-igdb" type="search" placeholder="IGDB / Steam / SteamDB bağlantısı, IGDB numarası ya da oyun adı"></div>
      <div class="satir"><input class="oyun-kapak" type="search" placeholder="Ya da kapak resmi adresi (https://…)"><button class="btn oyun-btn">Kaydet</button></div>
      <div class="satir"><label class="m"><input type="checkbox" data-alan="gizli"${e.gizli ? ' checked' : ''}> Sitede gizle (oyun değil)</label></div>
    </div></div>`;
}
function esSatiri(e) {
  const k = e.klasor_eslesmeleri || [];
  const adaylar = k.flatMap(x => x.adaylar || []).filter((a, i, l) => l.findIndex(b => b.id == a.id && b.tip == a.tip) == i)
    .map(a => ({ tip: a.tip, id: a.id, ad: a.ad, yil: a.yil, poster: a.poster }));
  const aramaAdi = k[0] ? `${k[0].ad || ''}${k[0].yil ? ' ' + k[0].yil : ''}` : `${e.baslik}${e.yil ? ' ' + e.yil : ''}`;
  const etiket = { belirsiz: 'Belirsiz', yok: 'Bulunamadı', otomatik: 'Otomatik', elle: 'Elle' }[e.eslesme];
  return `<div class="es" data-id="${e.id}">
    <a class="po" href="../#/eser/${e.id}" target="_blank">${posterHtml(e, 'w154')}</a>
    <div style="min-width:0">
      <div><b>${esc(e.baslik)}</b> ${e.yil ? `<span class="m">(${e.yil})</span>` : ''} <span class="durum ${e.eslesme}">${etiket}${e.eslesme_guveni ? ' · ' + Math.round(e.eslesme_guveni * 100) + '%' : ''}</span>
        ${e.tmdb_id ? `<a class="m" href="https://www.themoviedb.org/${e.tmdb_tip}/${e.tmdb_id}" target="_blank" rel="noopener">TMDB ↗</a>` : ''}</div>
      ${k.map(x => `<div class="kl">📁 ${esc(x.klasor)}${k.length > 1 ? ` <button class="btn g ib ayir-btn" data-depo="${x.depo_id}" data-klasor="${esc(x.klasor)}" title="Bu klasörü ayrı bir esere taşı, sonra kendi eşleşmesini seç">Ayır</button>` : ''}</div>`).join('')}
      <div class="adaylar">${adaylar.map(adayHtml).join('')}</div>
      <div class="satir"><input class="tq" type="search" value="${esc(aramaAdi)}" placeholder="Ad + yıl, TMDB ya da IMDb bağlantısı"><button class="btn g ara-btn">TMDB'de ara</button>
        ${e.eslesme != 'elle' || e.tmdb_id ? `<button class="btn g yok-btn" title="TMDB'de yok, klasör adıyla kalsın">TMDB'de yok</button>` : ''}</div>
      <div class="satir">
        <select data-alan="kategori_id">${KAT.map(c => `<option value="${c.id}"${c.id == e.kategori_id ? ' selected' : ''}>${esc(c.ad)}</option>`).join('')}</select>
        <select data-alan="yerli"><option value=""${e.yerli == null ? ' selected' : ''}>Yerli/Yabancı ?</option><option value="1"${e.yerli === true ? ' selected' : ''}>Yerli</option><option value="0"${e.yerli === false ? ' selected' : ''}>Yabancı</option></select>
        <label class="m"><input type="checkbox" data-alan="gizli"${e.gizli ? ' checked' : ''}> Sitede gizle</label>
      </div>
    </div></div>`;
}

// İzlediklerim
async function izlenenler() {
  const m = iskelet('izl');
  m.innerHTML = `<div class="sg" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">
    <div class="pn"><h3>Tek tek ekle</h3>
      <div class="satir"><select class="it-tip"><option value="multi">Film + Dizi</option><option value="movie">Film</option><option value="tv">Dizi</option></select>
        <input class="it-q" type="search" placeholder="Ad (yıl)"><button class="btn it-ara">Ara</button></div>
      <div class="adaylar it-sonuc"></div></div>
    <div class="pn"><h3>Toplu ekle</h3>
      <p class="m" style="margin-bottom:6px">Her satıra bir film: <span class="mono">Ad (Özgün Ad) (Yıl) etiketler</span>. TMDB'de aranır, önizlemeyi kontrol edip eklersiniz.</p>
      <textarea class="giris tp"></textarea>
      <div class="satir"><select class="tp-tip"><option value="movie">Film</option><option value="tv">Dizi</option></select><button class="btn tp-on">Önizle</button></div></div></div>
    <div class="tp-sonuc"></div>
    <h3 class="sh">Listedekiler <small class="m iz-sayac"></small></h3>
    <div class="satir"><input class="iz-q" type="search" placeholder="Listede ara…"></div>
    <div class="tablo"><table class="iz-tablo"></table></div>`;

  const listele = async () => {
    let q = sb.from('izlenenler').select('id,baslik,ozgun_baslik,yil,poster_yolu,kategori_id,eser_id,kaynak,olusturma,eserler(arsivde)', { count: 'exact' });
    const s = $('.iz-q', m).value.trim();
    if (s) q = q.or(['baslik', 'ozgun_baslik', 'tr_baslik'].map(k => `${k}.imatch."${aramaDeseni(s)}"`).join(','));
    const { data, count } = await q.order('olusturma', { ascending: false }).limit(300);
    $('.iz-sayac', m).textContent = `(${sayi(count)})`;
    $('.iz-tablo', m).innerHTML = `<tr><th></th><th>Ad</th><th>Yıl</th><th>Kategori</th><th>Arşivde</th><th>Kaynak</th><th></th></tr>` +
      (data || []).map(r => `<tr><td><div class="po">${posterHtml(r, 'w92')}</div></td><td>${esc(r.baslik)}<div class="m">${esc(r.ozgun_baslik && r.ozgun_baslik != r.baslik ? r.ozgun_baslik : '')}</div></td>
        <td>${r.yil || ''}</td><td>${esc(katAdi(r.kategori_id))}</td><td>${r.eserler?.arsivde ? '<span class="ok">✓</span>' : '<span class="m">silinmiş</span>'}</td><td class="m">${esc(r.kaynak || '')}</td>
        <td><button class="btn g ib iz-sil" data-id="${r.id}" title="Listeden çıkar">✕</button></td></tr>`).join('');
  };
  const izEkle = async (tip, tmdbId, kaynak) => {
    const d = await tmdbDetay(tip, tmdbId);
    const ulkeler = [...(d.origin_country || []), ...(d.production_countries || []).map(u => u.iso_3166_1)];
    let { data: e } = await sb.from('eserler').select('id,kategori_id,yerli').eq('tmdb_tip', tip).eq('tmdb_id', tmdbId).maybeSingle();
    const tarih = d.release_date || d.first_air_date || '';
    // Eseri yoksa (izleyip silinen) detay sayfası için "arşivde değil" bir eser kaydı oluştur
    if (!e) {
      const a = tmdbAlanlari(d, tip); const yerliTmdb = a._yerli; delete a._yerli;
      const kat = katId(tip == 'tv' ? 'dizi' : 'film');
      const ins = await sb.from('eserler').insert({ ...a, kategori_id: kat, yapi: tip == 'tv' ? 'dizi' : 'film', yerli: yerliTmdb, eslesme: 'otomatik', eslesme_guveni: 1, arsivde: false }).select('id,kategori_id,yerli').single();
      if (ins.error) throw ins.error;
      e = ins.data;
      if (tip == 'tv') await sezonlariYaz(e.id, d);
    }
    const satir = {
      eser_id: e?.id ?? null, tmdb_tip: tip, tmdb_id: tmdbId, kategori_id: e?.kategori_id ?? katId(tip == 'tv' ? 'dizi' : 'film'),
      baslik: gosterimAdi(d, e?.yerli), tr_baslik: d.title || d.name, ozgun_baslik: d.original_title || d.original_name, yil: tarih ? +tarih.slice(0, 4) : null,
      poster_yolu: posterSec(d, e?.yerli), yerli: e?.yerli ?? (ulkeler.length ? ulkeler.includes('TR') : null),
      turler: (d.genres || []).map(g => g.name), orijinal_dil: d.original_language || null, kaynak,
    };
    // Benzersiz indeks kısmi (tmdb_id boş olmayanlar) olduğu için upsert/on conflict kullanılamıyor: önce var mı bak
    const { data: varMi } = await sb.from('izlenenler').select('id').eq('tmdb_tip', tip).eq('tmdb_id', tmdbId).maybeSingle();
    if (varMi) return;
    const r = await sb.from('izlenenler').insert(satir);
    if (r.error) throw r.error;
  };

  $('.it-ara', m).onclick = async () => {
    const ad = $('.it-q', m).value.trim(); if (!ad) return;
    const yil = (ad.match(/\b(19|20)\d{2}\b/) || [])[0];
    try { const s = await tmdbAra(ad.replace(/\(?\b(19|20)\d{2}\b\)?/, '').trim(), $('.it-tip', m).value, yil);
      $('.it-sonuc', m).innerHTML = s.slice(0, 12).map(adayHtml).join('') || '<span class="m">Sonuç yok</span>'; } catch (e) { bildir(e.message, true); }
  };
  $('.it-q', m).onkeydown = e => { if (e.key == 'Enter') $('.it-ara', m).click(); };
  $('.it-sonuc', m).onclick = async e => {
    const a = e.target.closest('.aday'); if (!a) return;
    try { await izEkle(a.dataset.tip, +a.dataset.tmdb, 'elle'); a.classList.add('on'); bildir('Eklendi'); listele(); } catch (err) { bildir(err.message, true); }
  };

  // Toplu: satırları çöz, TMDB'de ara, önizleme
  let onizleme = [];
  $('.tp-on', m).onclick = async () => {
    const tip = $('.tp-tip', m).value;
    const satirlar = $('.tp', m).value.split('\n').map(s => s.trim()).filter(Boolean);
    const hedef = $('.tp-sonuc', m);
    hedef.innerHTML = `<div class="pn" style="margin-top:12px"><span class="m">0 / ${satirlar.length} aranıyor…</span></div>`;
    onizleme = [];
    for (const [i, s] of satirlar.entries()) {
      const c = satirCoz(s);
      let adaylar = [];
      try {
        adaylar = await tmdbAra(c.ad, tip, c.yil);
        if (!adaylar.length && c.ozgun) adaylar = await tmdbAra(c.ozgun, tip, c.yil);
      } catch (e) { bildir(e.message, true); return; }
      const iyi = adaylar.find(a => c.yil && a.yil == c.yil) || adaylar.find(a => c.yil && Math.abs(+a.yil - c.yil) == 1);
      onizleme.push({ s, c, adaylar: adaylar.slice(0, 6), secim: iyi ? `${iyi.tip}:${iyi.id}` : (adaylar[0] && !c.yil ? `${adaylar[0].tip}:${adaylar[0].id}` : '') });
      $('.m', hedef).textContent = `${i + 1} / ${satirlar.length} aranıyor…`;
    }
    const emin = onizleme.filter(o => o.secim).length;
    hedef.innerHTML = `<div class="pn" style="margin-top:12px"><h3>Önizleme: ${emin} eşleşti, ${onizleme.length - emin} kontrol gerekli</h3>
      <div class="tablo"><table><tr><th>Satır</th><th>TMDB eşleşmesi</th></tr>${onizleme.map((o, i) => `<tr${o.secim ? '' : ' class="uyari"'}>
        <td class="fn">${esc(o.s)}</td><td><select data-i="${i}" class="tp-sec" style="max-width:340px;background:var(--bg);color:var(--tx);border:1px solid var(--line);border-radius:6px;padding:4px">
          <option value="">— ekleme —</option>${o.adaylar.map(a => `<option value="${a.tip}:${a.id}"${o.secim == `${a.tip}:${a.id}` ? ' selected' : ''}>${esc(a.ad)} (${a.yil || '?'})${a.ozgun && a.ozgun != a.ad ? ' · ' + esc(a.ozgun) : ''}</option>`).join('')}</select></td></tr>`).join('')}</table></div>
      <div class="satir"><button class="btn tp-ekle">Seçilenleri ekle</button></div></div>`;
    $$('.tp-sec', hedef).forEach(x => x.onchange = () => { onizleme[+x.dataset.i].secim = x.value; });
    $('.tp-ekle', hedef).onclick = async ev => {
      ev.target.disabled = true;
      let n = 0;
      for (const o of onizleme.filter(o => o.secim)) {
        const [t, id] = o.secim.split(':');
        try { await izEkle(t, +id, 'toplu'); n++; ev.target.textContent = `${n} eklendi…`; } catch (err) { bildir(`${o.c.ad}: ${err.message}`, true); }
      }
      bildir(`${n} içerik eklendi`); hedef.innerHTML = ''; listele();
    };
  };
  m.addEventListener('click', async e => {
    const b = e.target.closest('.iz-sil'); if (!b) return;
    if (!b.classList.contains('onay')) { b.classList.add('onay'); b.textContent = 'Sil?'; b.style.width = 'auto'; b.style.padding = '0 8px'; return; }
    try { hataVarsa(await sb.from('izlenenler').delete().eq('id', +b.dataset.id), 'Silinemedi'); listele(); } catch { }
  });
  let t; $('.iz-q', m).oninput = () => { clearTimeout(t); t = setTimeout(listele, 300); };
  listele();
}
// "Ad (Özgün Ad) (Yıl) ETİKETLER" → {ad, ozgun, yil}
function satirCoz(s) {
  s = s.replace(/^\s*[\d]+[.)-]\s+/, '').replace(/\.(mkv|mp4|avi|m4v)$/i, '');
  const y = s.match(/^(.*?)\(\s*((?:19|20)\d{2})(?:\s*[-–]\s*(?:\d{4})?)?\s*\)/);
  let govde = y ? y[1] : s, yil = y ? +y[2] : null;
  if (!y) { const n = s.match(/^(.*?)[\s.]((?:19|20)\d{2})(?:[\s.]|$)/); if (n) { govde = n[1]; yil = +n[2]; } }
  govde = govde.replace(/\./g, ' ').trim();
  const o = govde.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  return { ad: (o ? o[1] : govde).trim(), ozgun: o ? o[2].trim() : null, yil };
}

// Dosyalar (çözünürlüğe göre, 4K üstte)
const ds = { q: '', coz: '', sayfa: 0 };
async function dosyalar() {
  const m = iskelet('dosya');
  m.innerHTML = `<div class="satir" style="margin-bottom:10px"><input class="dq" type="search" placeholder="Yolda ara…" value="${esc(ds.q)}">
    <select class="dc"><option value="">Tüm çözünürlükler</option><option>2160p</option><option>1080p</option><option>720p</option><option>SD</option><option value="hata">Okunamayanlar</option></select></div>
    <div class="sayac"></div><div class="tablo"><table class="dt"></table></div><div class="satir dsay"></div>`;
  $('.dc', m).value = ds.coz;
  const yukle = async () => {
    await kokleriYukle();
    let q = sb.from('dosyalar').select('id,eser_id,yol,boyut,sure_sn,cozunurluk,video_codec,hdr,bit_derinligi,ses,altyazi,sezon_no,bolum_no,okuma_hatasi,durum,ekstra,eserler(baslik),depolar(ad,tip,son_harf,ayarlar)', { count: 'exact' }).eq('durum', 'var');
    if (ds.q) q = q.filter('yol', 'imatch', aramaDeseni(ds.q));
    if (ds.coz == 'hata') q = q.not('okuma_hatasi', 'is', null); else if (ds.coz) q = q.eq('cozunurluk', ds.coz);
    const { data, count, error } = await q.order('yukseklik', { ascending: false, nullsFirst: false }).order('boyut', { ascending: false }).range(ds.sayfa * 200, ds.sayfa * 200 + 199);
    if (error) { $('.dt', m).innerHTML = `<tr><td>${esc(error.message)}</td></tr>`; return; }
    $('.sayac', m).textContent = `${sayi(count)} dosya`;
    $('.dt', m).innerHTML = `<tr><th>Çözünürlük</th><th>Eser</th><th>Video</th><th>Ses</th><th>Altyazı</th><th>Süre</th><th>Boyut</th><th>Konum</th></tr>` + data.map(d => `<tr>
      <td><b>${esc(d.cozunurluk || '?')}</b>${d.hdr ? `<div class="tech">${esc(d.hdr)}</div>` : ''}</td>
      <td><a href="../#/eser/${d.eser_id}" target="_blank">${esc(d.eserler?.baslik || '–')}</a>${d.sezon_no ? ` <span class="m">S${String(d.sezon_no).padStart(2, '0')}E${String(d.bolum_no ?? 0).padStart(2, '0')}</span>` : ''}${d.ekstra ? ' <span class="m">(ekstra)</span>' : ''}
        ${d.okuma_hatasi ? `<div class="uyari m">Okunamadı: ${esc(d.okuma_hatasi)}</div>` : ''}</td>
      <td class="mono m">${esc([d.video_codec, d.bit_derinligi ? d.bit_derinligi + '-bit' : ''].filter(Boolean).join(' '))}</td>
      <td class="m">${esc((d.ses || []).map(s => (s.dil || '??').toUpperCase() + (s.kanal ? ' ' + s.kanal : '')).join(', '))}</td>
      <td class="m">${esc((d.altyazi || []).map(a => (a.dil || '?').toUpperCase()).join(', '))}</td>
      <td class="m">${sure(d.sure_sn)}</td><td style="white-space:nowrap">${boyut(d.boyut)}</td>
      <td><button class="cp" data-cp="${esc(yolTam(d))}">${esc(yolTam(d))}</button></td></tr>`).join('');
    const sayfaSay = Math.ceil(count / 200);
    $('.dsay', m).innerHTML = sayfaSay > 1 ? Array.from({ length: sayfaSay }, (_, i) => `<button class="chip${i == ds.sayfa ? ' on' : ''}" data-s="${i}">${i + 1}</button>`).join('') : '';
  };
  $('.dsay', m).onclick = e => { const b = e.target.closest('[data-s]'); if (b) { ds.sayfa = +b.dataset.s; yukle(); } };
  $('.dc', m).onchange = e => { ds.coz = e.target.value; ds.sayfa = 0; yukle(); };
  let t; $('.dq', m).oninput = e => { clearTimeout(t); t = setTimeout(() => { ds.q = e.target.value.trim(); ds.sayfa = 0; yukle(); }, 300); };
  yukle();
}
// Depo kökü: Drive'da "I:\Drive'ım", disklerde "E:" (depolar.ayarlar.kok); yoksa son harf
const KOKLER = {};
async function kokleriYukle() {
  if (Object.keys(KOKLER).length) return;
  const { data } = await sb.from('depolar').select('ad,son_harf,ayarlar');
  for (const d of data || []) KOKLER[d.ad] = d.ayarlar?.kok || d.son_harf || '';
}
const yolTam = d => { const k = d.depolar?.ayarlar?.kok || KOKLER[d.depolar?.ad] || d.depolar?.son_harf || ''; return `${k ? k + '\\' : ''}${d.yol}`; };
document.addEventListener('click', e => {
  const c = e.target.closest('.cp'); if (!c) return;
  navigator.clipboard?.writeText(c.dataset.cp); const o = c.textContent; c.classList.add('done'); c.textContent = '✓ Kopyalandı';
  setTimeout(() => { c.classList.remove('done'); c.textContent = o; }, 1400);
});

// Ses dili boş
async function sesDili() {
  const m = iskelet('ses');
  await kokleriYukle();
  const { data, error } = await sb.rpc('admin_ses_dili_bos');
  if (error) { m.innerHTML = `<p class="bos">${esc(error.message)}</p>`; return; }
  const klasorler = {};
  for (const d of data) { const k = d.yol.split('\\').slice(0, -1).join('\\'); (klasorler[k] ||= []).push(d); }
  const csv = () => {
    const satir = ['Depo;Yol;Eser'].concat(data.map(d => [d.depo, yolTam({ yol: d.yol, depolar: { ad: d.depo, son_harf: d.son_harf } }), d.baslik || ''].map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + satir.join('\r\n')], { type: 'text/csv' }));
    a.download = 'ses-dili-bos.csv'; a.click();
  };
  m.innerHTML = `<p class="m" style="margin-bottom:10px">Ses parçasında dil etiketi olmayan <b>${sayi(data.length)}</b> dosya, ${sayi(Object.keys(klasorler).length)} klasörde. Düzelttikten sonra diski yeniden taratınca listeden düşer.</p>
    <div class="satir" style="margin-bottom:10px"><button class="btn g csv">CSV indir</button></div>
    ${Object.entries(klasorler).map(([k, l]) => `<details class="sea"><summary><span class="fn">📁 ${esc(k)}</span><span class="m">${l.length}</span></summary>
      ${l.map(d => `<div class="ep"><button class="cp" data-cp="${esc(yolTam({ yol: d.yol, depolar: { ad: d.depo, son_harf: d.son_harf } }))}">${esc(d.yol.split('\\').pop())}</button>
        <div class="m">${esc((d.ses || []).map(s => (s.dil || '??').toUpperCase() + ' ' + (s.codec || '')).join(', '))}</div></div>`).join('')}</details>`).join('')}`;
  $('.csv', m).onclick = csv;
}


// İçerik istekleri: bekleme listesi, durum, notlar; admin kendi isteğini de ekler
const IST_DURUM = { bekliyor: 'Bekliyor', indirilecek: 'İndirilecek', 'sezon-bekleniyor': 'Sezon bekleniyor', indirilebilir: 'İndirilebilir', eklendi: 'Eklendi', reddedildi: 'Reddedildi' };
async function istekler() {
  const m = iskelet('istek');
  const durumSuz = sessionStorage.getItem('ist_d') || '';
  let q = sb.from('istekler').select('*,istek_notlari(id,yazar,takma_ad,metin,gizli,olusturma)').order('oy', { ascending: false }).order('olusturma', { ascending: false }).limit(500);
  if (durumSuz) q = q.eq('durum', durumSuz);
  const { data, error } = await q;
  if (error) { m.innerHTML = `<p class="bos">${esc(error.message)}</p>`; return; }
  const tarih = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
  const bekleyen = data.filter(r => r.durum == 'bekliyor').length;
  m.innerHTML = `<div class="pn" style="margin-bottom:12px"><h3>Archviess isteği ekle</h3>
      <div class="satir"><input class="giris ia" placeholder="Film/dizi adı, TMDB bağlantısı ya da tt…" style="flex:1"><button class="btn ib-ara">Ara</button></div>
      <input class="giris ia-not" maxlength="500" placeholder="Not (isteğe bağlı, Archviess adıyla görünür; ardından sonuçtan \"İstek ekle\" de)" style="width:100%;margin-top:8px">
      <div class="ia-sonuc" style="display:grid;gap:8px;margin-top:8px"></div></div>
    <div class="chips" style="padding:0 0 10px;border:0"><button class="chip${durumSuz ? '' : ' on'}" data-fd="">Hepsi (${data.length})</button>${Object.entries(IST_DURUM).map(([k, a]) => `<button class="chip${durumSuz == k ? ' on' : ''}" data-fd="${k}">${a}</button>`).join('')}</div>
    ${durumSuz ? '' : `<p class="m" style="margin-bottom:10px">Bekleyen: <b>${bekleyen}</b></p>`}
    <div class="il">${data.length ? data.map(r => `<article class="ist-k" data-id="${r.id}">
      <div class="ist-po">${r.poster_yolu ? `<img src="${resim(r.poster_yolu, 'w154')}" alt="" loading="lazy">` : ''}</div>
      <div class="ist-bilgi"><b>${esc(r.baslik)}</b>
        <div class="m">${r.yil || ''} · ${r.tmdb_tip == 'tv' ? 'Dizi' : 'Film'}${r.sezon_no ? ` · ${r.sezon_no}. sezon` : ''} · ${r.kaynak == 'archviess' ? 'Archviess' : esc(r.takma_ad || 'Ziyaretçi')} · ${tarih(r.olusturma)} · ▲ ${r.oy}</div>
        <div class="ist-alt"><select class="srt i-d">${Object.entries(IST_DURUM).map(([k, a]) => `<option value="${k}"${r.durum == k ? ' selected' : ''}>${a}</option>`).join('')}</select>
          <button class="btn g i-g">${r.gizli ? 'Göster' : 'Gizle'}</button><button class="btn g i-s">Sil</button>
          <a class="btn g" target="_blank" rel="noopener" href="https://www.themoviedb.org/${r.tmdb_tip}/${r.tmdb_id}">TMDB ↗</a></div>
        <div class="ist-notlar">${(r.istek_notlari || []).sort((a, b) => a.olusturma < b.olusturma ? -1 : 1).map(n => `<div class="ist-n${n.yazar == 'admin' ? ' ad' : ''}" data-n="${n.id}"><div class="m"><b>${n.yazar == 'admin' ? 'Archviess' : esc(n.takma_ad || 'Ziyaretçi')}</b> · ${tarih(n.olusturma)}${n.gizli ? ' · gizli' : ''}
            <button class="chip n-g">${n.gizli ? 'göster' : 'gizle'}</button><button class="chip n-s">sil</button></div><div>${esc(n.metin)}</div></div>`).join('')}
          <div class="satir"><input class="giris i-nt" maxlength="500" placeholder="Not yaz (Archviess adıyla görünür)" style="flex:1"><button class="btn g i-nk">Ekle</button></div></div>
      </div></article>`).join('') : '<p class="bos">İstek yok.</p>'}</div>`;
  m.onclick = async e => {
    const f = e.target.closest('[data-fd]'); if (f) { sessionStorage.setItem('ist_d', f.dataset.fd); return istekler(); }
    const kart = e.target.closest('.ist-k'); const id = kart && +kart.dataset.id;
    if (e.target.closest('.i-g')) { const r = data.find(x => x.id == id); hataVarsa(await sb.from('istekler').update({ gizli: !r.gizli }).eq('id', id), 'Güncellenemedi'); return istekler(); }
    if (e.target.closest('.i-s')) { if (!confirm('İstek ve notları silinsin mi?')) return; hataVarsa(await sb.from('istekler').delete().eq('id', id), 'Silinemedi'); return istekler(); }
    if (e.target.closest('.i-nk')) { const t = $('.i-nt', kart).value.trim(); if (!t) return; hataVarsa(await sb.from('istek_notlari').insert({ istek_id: id, yazar: 'admin', metin: t.slice(0, 500) }), 'Not eklenemedi'); return istekler(); }
    const n = e.target.closest('[data-n]');
    if (n && e.target.closest('.n-s')) { hataVarsa(await sb.from('istek_notlari').delete().eq('id', +n.dataset.n), 'Silinemedi'); return istekler(); }
    if (n && e.target.closest('.n-g')) { const nn = data.flatMap(r => r.istek_notlari).find(x => x.id == +n.dataset.n); hataVarsa(await sb.from('istek_notlari').update({ gizli: !nn.gizli }).eq('id', nn.id), 'Güncellenemedi'); return istekler(); }
  };
  m.onchange = async e => { const s = e.target.closest('.i-d'); if (!s) return; const id = +s.closest('.ist-k').dataset.id; hataVarsa(await sb.from('istekler').update({ durum: s.value }).eq('id', id), 'Güncellenemedi'); bildir('Durum güncellendi.'); };
  const sonuc = $('.ia-sonuc', m);
  const ara = async () => {
    const a = $('.ia', m).value.trim(); if (!a) return;
    sonuc.innerHTML = '<p class="m">Aranıyor…</p>';
    try {
      const r = (await tmdbAra(a)).filter(x => x.tip == 'movie' || x.tip == 'tv').slice(0, 8);
      sonuc.innerHTML = r.map((x, i) => `<div class="ist-r"><div class="ist-po">${x.poster ? `<img src="${resim(x.poster, 'w154')}" alt="">` : ''}</div>
        <div class="ist-bilgi"><b>${esc(x.ad)}</b><div class="m">${x.yil || ''} · ${x.tip == 'tv' ? 'Dizi' : 'Film'}</div>
        <div class="satir">${x.tip == 'tv' ? '<input class="giris sz" type="number" min="1" placeholder="Sezon (ops.)" style="width:120px">' : ''}</div>
<button class="btn" data-ek="${i}">İstek ekle</button></div></div>`).join('') || '<p class="m">Sonuç yok.</p>';
      sonuc._r = r;
    } catch (er) { sonuc.innerHTML = `<p class="uyari">${esc(er.message)}</p>`; }
  };
  $('.ib-ara', m).onclick = ara;
  $('.ia', m).addEventListener('keydown', e => { if (e.key == 'Enter') ara(); });
  sonuc.onclick = async e => {
    const b = e.target.closest('[data-ek]'); if (!b) return;
    const x = sonuc._r[+b.dataset.ek], kap = b.parentElement, sz = +($('.sz', kap)?.value || 0) || null, not = $('.ia-not', m).value.trim();
    const yeni = hataVarsa(await sb.from('istekler').insert({ kaynak: 'archviess', tmdb_id: x.id, tmdb_tip: x.tip, sezon_no: sz, baslik: x.ad, yil: x.yil ? +x.yil : null, poster_yolu: x.poster || null, durum: sz ? 'sezon-bekleniyor' : 'bekliyor' }).select('id').single(), 'Eklenemedi (zaten var olabilir)');
    if (not) hataVarsa(await sb.from('istek_notlari').insert({ istek_id: yeni.id, yazar: 'admin', metin: not.slice(0, 500) }), 'İstek eklendi ama not eklenemedi');
    bildir('İstek eklendi.'); istekler();
  };
}

// Özeti olmayan eserler: elle Türkçe özet yaz
async function ozetsizler() {
  const m = iskelet('ozetsiz');
  const { data, error } = await sb.from('eserler').select('id, baslik, yil, kategori_id, bilgiler')
    .eq('arsivde', true).is('ozet', null).order('baslik').limit(500);
  if (error) { m.innerHTML = `<p class="bos">${esc(error.message)}</p>`; return; }
  if (!data.length) { m.innerHTML = '<p class="bos">Özeti olmayan eser kalmadı.</p>'; return; }
  m.innerHTML = `<p class="m" style="margin-bottom:10px">Özeti olmayan <b>${sayi(data.length)}</b> eser. Yazdığınız Türkçe özet kaydedilir; TMDB/IGDB yenilemesi ezmez. TMDB'de sonradan Türkçe özet çıkarsa o geçerli olur.</p>
    ${data.map(e => `<div class="ep ozs" data-id="${e.id}" style="display:block;margin-bottom:14px">
      <b>${esc(e.baslik)}</b> <span class="m">${e.yil || ''} · ${esc(katAdi(e.kategori_id))}</span>
      <textarea rows="3" style="width:100%;margin:6px 0" placeholder="Türkçe özet…"></textarea>
      <button class="btn g kaydet">Kaydet</button></div>`).join('')}`;
  $$('.ozs', m).forEach(k => {
    $('.kaydet', k).onclick = async () => {
      const yazi = $('textarea', k).value.trim();
      if (!yazi) return;
      const e = data.find(x => x.id == k.dataset.id);
      hataVarsa(await sb.from('eserler').update({ ozet: yazi, ozet_dil: 'tr', bilgiler: { ...(e.bilgiler || {}), ozet_elle: true } }).eq('id', e.id), 'Kaydedilemedi');
      bildir('Özet kaydedildi');
      k.remove();
    };
  });
}

// Kategori → bağlı klasörler. Sabit klasörler deponun son taramasından (kok_yollar + ayarlar.klasorler), ekler ek_klasorler'den gelir.
function kategoriKlasorleri(depolar, ekler) {
  const liste = ekler.map(x => ({ slug: x.kategori_slug, depo: depolar.find(y => y.id == x.depo_id), yol: x.klasor, ek: true, aktif: x.aktif }));
  for (const x of depolar) {
    const kural = Object.entries(x.ayarlar?.klasorler || {}).sort((a, b) => b[0].length - a[0].length);
    for (const yol of x.kok_yollar || []) {
      if (liste.some(l => l.ek && l.depo?.id == x.id && l.yol == yol)) continue;
      // Kuralı olmayan klasör son taramada yoktu (eski kayıt): gösterme
      const slug = kural.find(([k]) => yol == k || yol.startsWith(k + '\\'))?.[1];
      if (slug) liste.push({ slug, depo: x, yol, ek: false, aktif: true });
    }
  }
  return liste;
}

// Kaynaklar: kategorilerin klasörleri, taramayı başlat ve klasör bağla
async function kaynaklar() {
  const m = iskelet('kaynak');
  const [d, e] = await Promise.all([
    sb.from('depolar').select('id,ad,tip,kimlik,son_harf,son_tarama,son_gorulme,kok_yollar,ayarlar').in('tip', ['drive', 'harddisk']).order('ad'),
    sb.from('ek_klasorler').select('*').order('id'),
  ]);
  if (e.error) { m.innerHTML = `<p class="bos">${esc(e.error.message)}<br>Veritabanı güncellemesi (018) henüz uygulanmamış olabilir. Bilgisayarda guncelle.bat bir kez çalışınca uygulanır.</p>`; return; }
  const depolar = d.data || [], ekler = e.data || [];
  const depoAdi = id => depolar.find(x => x.id == id)?.ad || '?';
  const tarih = t => t ? new Date(t).toLocaleString('tr-TR') : '–';
  const bagli = kategoriKlasorleri(depolar, ekler);
  // Bu bilgisayarda Dosya Gezgini'nde açar (archviess-ac.ps1). Harddiskte seri numarasıyla takılı sürücü aranır, yoksa "takılı değil" uyarısı çıkar.
  const acBag = x => {
    const kok = (x.depo.tip == 'drive' ? x.depo.ayarlar?.kok || x.depo.son_harf : x.depo.son_harf || x.depo.ayarlar?.kok) || '';
    if (!/^[A-Za-z]:/.test(kok)) return '';
    const p = new URLSearchParams({ yol: kok.replace(/\\+$/, '') + '\\' + x.yol });
    if (x.depo.tip == 'harddisk') { p.set('seri', x.depo.kimlik); p.set('disk', x.depo.ad); }
    return ` <a class="btn g" href="archviess://ac/?${esc(p.toString())}" title="Bu bilgisayarda Dosya Gezgini'nde aç" style="text-decoration:none;padding:2px 8px">📂 Aç</a>`;
  };
  // Drive klasörü: tarayıcıda Google Drive'da açar (kimlik ve hesap taramada okunur)
  const driveBag = x => {
    const id = x.depo.tip == 'drive' && x.depo.ayarlar?.klasor_drive_id?.[x.yol];
    if (!id) return '';
    const hesap = x.depo.ayarlar?.drive_hesabi;
    const url = `https://drive.google.com/drive/folders/${encodeURIComponent(id)}${hesap ? '?authuser=' + encodeURIComponent(hesap) : ''}`;
    return ` <a class="btn g" href="${esc(url)}" target="_blank" rel="noopener" title="Google Drive'da tarayıcıda aç" style="text-decoration:none;padding:2px 8px">☁ Drive</a>`;
  };
  const klasorSatiri = (x, i) => `<div class="fl"><span>${x.depo ? `<svg width="13" height="13"><use href="#${x.depo.tip}"/></svg> ` : ''}<b>${esc(x.yol)}</b> <span class="m">· ${esc(x.depo?.ad || '?')}${x.ek ? ' · panelden bağlandı' : ''}${x.aktif ? '' : ' · duraklatıldı'}</span></span><span style="white-space:nowrap"><span class="m" data-say="${i}"></span>${x.depo ? acBag(x) + driveBag(x) : ''}</span></div>`;
  const kategoriBlogu = k => {
    const satirlar = bagli.map((x, i) => x.slug == k.slug ? klasorSatiri(x, i) : '').join('');
    return `<div style="margin-top:10px"><b>${esc(k.ad)}</b>${satirlar || `<div class="m">${k.slug == 'pc-oyun' ? 'GOG Galaxy oyun kütüphanesinden gelir' : 'Bağlı klasör yok'}</div>`}</div>`;
  };
  m.innerHTML = `<div class="sg">
    <div class="pn"><h3>Kategorilerin klasörleri</h3>
      <p class="m">Her kategorinin hangi klasörlerden tarandığı ve o klasörden arşivdeki dosya sayısı. Son taramadaki duruma göredir. 📂 Aç, klasörü bu bilgisayarda Dosya Gezgini'nde açar; disk takılı değilse uyarır. ☁ Drive, Drive klasörünü tarayıcıda açar.</p>
      ${KAT.map(kategoriBlogu).join('')}</div>
    <div class="pn"><h3>Tara</h3>
      <p class="m" style="margin-bottom:8px">Bu bilgisayarda takılı diskleri ve açık Drive'ları tarar, siteyi günceller ve oyun kütüphanesini yeniler. Tarayıcı bilgisayarda çalışır: düğmeye basınca tarayıcı "ARCHVIESS'i aç?" diye sorar, onaylayın (dosya açıcı kurulu olmalı). Her pazartesi 12:00'de kendiliğinden de çalışır (yedek 15:00'te alınır).</p>
      <div class="satir"><a class="btn tara" href="archviess://guncelle/" style="text-decoration:none">Taramayı başlat</a><button class="btn g yenile">Durumu yenile</button></div>
      <div style="margin-top:10px">${depolar.map(x => `<div class="fl"><span><svg width="13" height="13"><use href="#${x.tip}"/></svg> ${esc(x.ad)}</span><span class="m">Son tarama: ${tarih(x.son_tarama)}</span></div>`).join('')}</div></div>
    <div class="pn"><h3>Klasör bağla</h3>
      <p class="m" style="margin-bottom:8px">Bir klasörü kategoriye bağlayın: içindeki tüm videolar sonraki taramada o kategoride listelenir. Klasör, taranan depo (Drive veya disk) içinde olmalı; yolu tam (<code>E:\\FİLM\\EK</code>) ya da depo köküne göre (<code>FİLM\\EK</code>) yazabilirsiniz.</p>
      <div class="satir"><select class="giris kd">${depolar.map(x => `<option value="${x.id}">${esc(x.ad)}</option>`).join('')}</select></div>
      <input class="giris kk" placeholder="Klasör yolu, örn. E:\\YABANCI FİLMLER\\EK" style="margin:6px 0">
      <div class="satir"><select class="giris kc">${KAT.filter(k => k.slug != 'pc-oyun').map(k => `<option value="${k.slug}">${esc(k.ad)}</option>`).join('')}</select>
        <select class="giris ky"><option value="">Yerli/Yabancı: otomatik</option><option value="false">Yabancı</option><option value="true">Yerli</option></select></div>
      <label class="m" style="display:block;margin:6px 0"><input type="checkbox" class="ks"> Alt klasörler "Ad (1992-1996)" gibi seri klasörleri (içindeki her klasör ayrı eser)</label>
      <div class="satir"><button class="btn kekle">Bağla</button><span class="m kd-durum"></span></div></div>
    <div class="pn"><h3>Bağlı ek klasörler</h3>${ekler.length ? ekler.map(x => `<div class="fl"><span><b>${esc(x.klasor)}</b> <span class="m">· ${esc(depoAdi(x.depo_id))} · ${esc(katAdi(katId(x.kategori_slug)) || x.kategori_slug)}${x.yerli === true ? ' · yerli' : x.yerli === false ? ' · yabancı' : ''}${x.aktif ? '' : ' · duraklatıldı'}</span></span>
      <span><button class="btn g" data-dur="${x.id}">${x.aktif ? 'Duraklat' : 'Sürdür'}</button> <button class="btn g" data-sil="${x.id}">Kaldır</button></span></div>`).join('')
      + '<p class="m" style="margin-top:8px">Kaldırmak sadece taramayı durdurur; arşivdeki kayıtlar silinmez.</p>' : '<p class="m">Henüz ek klasör yok.</p>'}</div></div>`;
  bagli.forEach(async (x, i) => {
    if (!x.depo) return;
    // LIKE deseninde ters bölü, % ve _ kaçırılır
    const desen = (x.yol + '\\').replace(/[\\%_]/g, '\\$&') + '%';
    const r = await sb.from('dosyalar').select('id', { count: 'exact', head: true }).eq('depo_id', x.depo.id).eq('durum', 'var').like('yol', desen);
    const y = $(`[data-say="${i}"]`, m);
    if (y && !r.error) y.textContent = `${sayi(r.count)} dosya`;
  });
  $('.yenile', m).onclick = () => kaynaklar();
  $('.kekle', m).onclick = async () => {
    const durum = $('.kd-durum', m);
    let yol = $('.kk', m).value.trim().replace(/\//g, '\\').replace(/^[A-Za-z]:\\+(?:Drive[''’]ım\\+)?/i, '').replace(/^\\+|\\+$/g, '');
    if (!yol) { durum.innerHTML = '<span class="uyari">Klasör yolu yazın</span>'; return; }
    const yerli = $('.ky', m).value;
    const r = await sb.from('ek_klasorler').insert({ depo_id: +$('.kd', m).value, klasor: yol, kategori_slug: $('.kc', m).value, yerli: yerli === '' ? null : yerli === 'true', seri: $('.ks', m).checked });
    if (r.error) { durum.innerHTML = `<span class="uyari">${esc(r.error.message.includes('duplicate') ? 'Bu klasör zaten bağlı' : r.error.message)}</span>`; return; }
    bildir('Klasör bağlandı: Taramayı başlatınca listeye girer'); kaynaklar();
  };
  m.addEventListener('click', async ev => {
    const sil = ev.target.closest('[data-sil]'), dur = ev.target.closest('[data-dur]');
    if (sil) { hataVarsa(await sb.from('ek_klasorler').delete().eq('id', sil.dataset.sil), 'Kaldırılamadı'); kaynaklar(); }
    if (dur) { const x = ekler.find(k => k.id == dur.dataset.dur); hataVarsa(await sb.from('ek_klasorler').update({ aktif: !x.aktif }).eq('id', x.id), 'Kaydedilemedi'); kaynaklar(); }
  });
}

// Ayarlar
async function ayarlar() {
  const m = iskelet('ayar');
  const { data } = await sb.from('admin_ayarlari').select('*');
  const a = Object.fromEntries((data || []).map(r => [r.anahtar, r.deger]));
  m.innerHTML = `<div class="sg"><div class="pn"><h3>TMDB API anahtarı</h3>
      <p class="m" style="margin-bottom:8px">Eşleşme düzeltme ve İzlediklerim aramaları için. Sadece adminler görür.</p>
      <input class="giris tk" type="password" autocomplete="off" value="${esc(a.tmdb_api_key || '')}" placeholder="32 karakterlik v3 anahtarı">
      <div class="satir"><button class="btn tk-kaydet">Kaydet</button><span class="m tk-durum">${a.tmdb_api_key ? '<span class="ok">✓ kayıtlı</span>' : 'Kayıtlı değil'}</span></div></div>
    <div class="pn"><h3>OMDb API anahtarı</h3>
      <p class="m" style="margin-bottom:8px">TMDB'de olmayan içerikleri IMDb verisiyle eşleştirmek için. Eşleşmeler sekmesinde IMDb bağlantısı yapıştırın.</p>
      <input class="giris ok-anahtar" type="password" autocomplete="off" value="${esc(a.omdb_api_key || '')}" placeholder="8 karakterlik anahtar">
      <div class="satir"><button class="btn ok-kaydet">Kaydet</button><span class="m ok-durum">${a.omdb_api_key ? '<span class="ok">✓ kayıtlı</span>' : 'Kayıtlı değil'}</span></div></div>
    <div class="pn"><h3>Oturum</h3><p class="m">${esc((await sb.auth.getUser()).data.user?.email || '')}</p></div></div>`;
  $('.tk-kaydet', m).onclick = async () => {
    const v = $('.tk', m).value.trim();
    try {
      TMDB_ANAHTAR = v; await tmdb('/configuration');
      hataVarsa(await sb.from('admin_ayarlari').upsert({ anahtar: 'tmdb_api_key', deger: v }), 'Kaydedilemedi');
      $('.tk-durum', m).innerHTML = '<span class="ok">✓ kayıtlı ve çalışıyor</span>';
    } catch (e) { $('.tk-durum', m).innerHTML = `<span class="uyari">${esc(e.message)}</span>`; }
  };
}

document.addEventListener('click', async ev => {
  if (!ev.target.closest('.ok-kaydet')) return;
  const v = $('.ok-anahtar').value.trim(), d = $('.ok-durum');
  try {
    OMDB_ANAHTAR = v; await omdb({ i: 'tt0111161' });
    hataVarsa(await sb.from('admin_ayarlari').upsert({ anahtar: 'omdb_api_key', deger: v }), 'Kaydedilemedi');
    d.innerHTML = '<span class="ok">✓ kayıtlı ve çalışıyor</span>';
  } catch (e) { d.innerHTML = `<span class="uyari">${esc(e.message)}</span>`; }
});

// ─── Giriş ───
function girisEkrani(mesaj = '') {
  ana.innerHTML = `<div class="giris-kutu"><div class="pn"><h3 style="font-size:16px;margin-bottom:6px">Yönetim paneli</h3>
    <p class="m" style="margin-bottom:16px">Sadece yetkili Google hesapları girebilir.</p>
    ${mesaj ? `<p class="uyari" style="margin-bottom:14px;font-size:13px">${mesaj}</p>` : ''}
    <button class="gbtn"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Google ile giriş yap</button>
    </div></div>`;
  $('.gbtn', ana).onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
}

const SAYFALAR = { ozet, esles: eslesmeler, izl: izlenenler, dosya: dosyalar, ses: sesDili, istek: istekler, ozetsiz: ozetsizler, kaynak: kaynaklar, ayar: ayarlar };
const yonlendir = () => (SAYFALAR[(location.hash.match(/^#\/(\w+)/) || [])[1]] || ozet)();

(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return girisEkrani();
  const { data: admin } = await sb.rpc('is_admin');
  if (!admin) {
    const eposta = session.user?.email || '';
    await sb.auth.signOut();
    return girisEkrani(`${esc(eposta)} bu panel için yetkili değil.`);
  }
  const [{ data: k }, { data: a }] = await Promise.all([
    sb.from('kategoriler').select('*').order('sira'),
    sb.from('admin_ayarlari').select('anahtar,deger').in('anahtar', ['tmdb_api_key', 'omdb_api_key']),
  ]);
  KAT = k || [];
  const ay = Object.fromEntries((a || []).map(r => [r.anahtar, r.deger]));
  TMDB_ANAHTAR = ay.tmdb_api_key || ''; OMDB_ANAHTAR = ay.omdb_api_key || '';
  window.addEventListener('hashchange', yonlendir);
  yonlendir();
})();
