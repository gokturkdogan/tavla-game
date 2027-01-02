# Ürün kararları

Bu kayıt değişen kararların tek özeti. Yeni bir karar öncekinin yerini alsın. Ayrıntılar ilgili fazda kalsın.

## Sabit istekler

- Mobil web ve kurulabilir PWA. Türkçe ve doğal Rusça. Three.js ile gerçek 3D çapraz masa, taş ve zarlar, özenli sesler, logo ve favicon.
- Gerçek iki oyunculu çevrimiçi tavla. Sadece e-posta ile üyelik. Görünen isim ve hazır avatar. Fotoğraf yükleme veya URL'den çekme yok.
- Hedef Vercel ve mevcut Neon PostgreSQL. Boş olduğu doğrulandı, şema faz 08'de kullanıcı onayıyla kuruldu.

## Başlangıç varsayımları

- Oyunun adı yalnız Tavla, amblemde harf bulunmaz. `sedef` ile başlayan rol, çerez, depo ve önbellek adları teknik addır. Oturum çerezinin öneki marka adından türemez, değişirse herkes oturumdan düşer. İlk sürüm kısa tavla, tek el, küpsüz. Normal, mars, katmerli mars. Bahis, ödeme ve serbest metinli sohbet kapsam dışında. Bilgisayar yalnız antrenmanda oynar, kuyrukta boş yeri doldurmaz. Maçta yalnız hazır sözler ve ifadeler gönderilir. Altın parayla alınmaz, bahse konmaz, oyuncular arasında aktarılmaz.
- Hızlı eşleşme, özel kod/bağlantı ve iki taraflı rövanş. Tur başına 90 saniye. Süre ve marka tek ayardan değişir.
- Giriş e-posta ve şifreyle, Better Auth. E-posta kodu yalnız kayıtta adresi onaylar ve unutulan şifreyi yeniler, gönderim Gmail SMTP ile. Takma ad, 16 ücretsiz ve altınla alınan 8 hareketli yerel avatar.
- Next.js App Router, pnpm, TypeScript, Drizzle ve Neon. Gerçek zamanlı bildirim için isteğe bağlı Ably. Anahtarsız ortamda sürüm sorgulama ile maç çalışır.
- Dikey ve yatay telefonda oynanır. Çevrimdışı ekran desteklenir. Canlı maç bağlantı ister.

## Teknik temel

- Node 26 LTS ve pnpm 10. Node sürümü `pnpm-workspace.yaml`, pnpm sürümü `package.json` içinde sabit. Vercel ikisini de destekler.
- TypeScript 6.0 ve ESLint 9. Next lint eklentileri TypeScript 7 ve ESLint 10'u henüz tam desteklemiyor. Destek gelince yükselt.
- Maç dışındaki her ekranın üst çubuğunda tek ayar düğmesi vardır. Panelinde zemini bayrak olan dil düğmeleri, ses ayarları ve lobide, Profilim'de ayrıca ad, avatar ve çıkış durur. Kaydedince panel kapanır, oyuncu bulunduğu ekranda kalır. Bayraklar satır içi SVG'dir, telefon emojisine bağlı değildir. Maçta ses maç menüsündedir.
- Dil URL'de değil, `sedef-dil` çerezinde. Seçim yoksa tarayıcı dili, o da yoksa TR. Dil değişince sayfa yenilenmez. Çerez yalnız açık seçimde yazılır, girişten sonra da profil dilinden önce gelir ve profile yazılır.
- Metinler `src/i18n/messages/` altında ekran bazlı kataloglarda. Ayrı i18n paketi yok, çoğul, sayı ve tarih `Intl` ile. Ekran yalnız kendi kataloğunu `useText` ile alır, hata metin değil anahtar olarak tutulur.
- Maç dışı ekranlar `src/ui/screen.tsx` iskeletini kullanır. Çalışmayan eylem yayına çıkmaz, önizlemede kalır. Parmakla yakınlaştırma, uçta esneme ve çekerek yenileme her ekranda kapalıdır (`globals.css`, `gesture-guard.ts`). Büyütme tarayıcı menüsü, klavye ve sistem yazı boyuyla yapılır, `user-scalable=no` yazılmaz. Masa görseli `pnpm marka:masa` ile gerçek 3D sahneden çekilir, elle çizilmez.
- Marka adı ve ana renkler `src/brand.ts`, avatar kimlikleri `src/avatars.ts`. Simge, avatar ve README çizimleri elle değil `pnpm marka` ile, README'nin oyun kayıtları `pnpm tanitim`, vitrini `pnpm marka:vitrin` ile değişir. README az yazılı ve görsel ağırlıklıdır, ayrıntı kapalı bölümlerde durur.
- Başlık Cormorant 600, gövde Onest. `page.dev.tsx` önizlemeleri yalnız `next dev`'de açılır.
- Sunucu modülleri `server-only` ve lint sınırıyla istemciden ayrı. `src/game` React, Next ve Three içe aktaramaz, saat ve rastgelelik kullanamaz.
- Motor `@/game` üzerinden kullanılır. Kaydedilen eylemler açılış, zar ve turdur. Pas ayrı eylem değildir, hamlesiz zardan türer. Tarayıcıdaki taslak ve sunucudaki karar aynı `playSteps` işlevinden geçer.
- Sahne düz `three` ile `src/scene` altında. React Three Fiber yok, React yalnız `TableCanvas` üzerinden durum verir. Three.js `import()` ile iner, statik içe aktarımı lint engeller.
- Kamera iki oyuncu için aynıdır. Yön `slotOf` ile eşlenir, 1. yer hep bakanın yakın sağı ve cebidir. Çizim yalnız değişimde yapılır, masanın girmeyeceği alan `--table-inset` ile verilir.
- Onaylanmamış tur `src/play/draft.ts` içinde saf bir taslaktır, yalnız motorun izin verdiği adımları biriktirir. Aynı hedefe sonucu farklı yollar varsa oyuncuya sorulur, sonuç aynıysa sorulmaz.
- Maç ekranı `src/ui/match/match-table.tsx`. Durumu, zarı ve pası dışarıdan alır, dışarıya yalnız "zar at" ve tamamlanmış tur verir. Yerel deneme `/onizleme/oyun` ve çevrimiçi maç aynı bileşeni kullanır.
- Zar fizik değil, sonu belli harekettir. Üst yüz atıştan önce bilinir, sonuç gelmeden zar havada döner. Zarlar sağ kanadın orta şeridinde durur, buraya pul girmez.
- Masada görünen her hareket `setPath` ile verilen ara tahtalardan türer. Zar, uçan pul inmeden atılmaz. Azaltılmış harekette geçişler anlıktır.
- Sesler dosya değil, `src/audio/synth.ts` içindeki tariflerden cihazda üretilir. Web Audio bağlamı ilk dokunuşta kurulur, tek yönetici `src/audio/sound.ts`. Tercih `sedef-ses` anahtarıyla cihazda kalır, ortam sesi varsayılan kapalı.
- Temas sesi hamle olayından değil, sahnedeki temastan doğar. Onayla geri gelen aynı tahta bu yüzden ikinci kez çalmaz. Sıra, eşleşme ve sonuç maç kimliği taşıyan anahtarla bir kez çalar. Duyulamayan ses biriktirilmez.
- Sonuç, son pul masaya inince yazılır ve duyulur. Lobiden maça geçişte canlı masa, görselin yerinden ve merceğinden başlar (`table-handoff.ts`, `glideCamera`). Görselin çekim payı değişirse `PICTURE_PAD` de değişir.
- En çok zar zorunluluğu son pulda da geçerlidir. 5. hanede tek pul ve 6-1 ile önce 1, sonra 6 oynanır, el yine o turda biter.
- Kayıt biçimi `RULES_VERSION` taşır. `parseState` sonucu tahtadan yeniden hesaplar, kayıttaki puana güvenmez.

## Veritabanı

- Sürücü `pg` havuzu ve Drizzle. Vercel'in Node.js ortamında `attachDatabasePool` ile çalışır, etkileşimli işlem destekler. Tek seferlik Neon HTTP sürücüsü kullanılmaz. TLS sertifikası her zaman doğrulanır.
- Çok adımlı yazma `transact` içinden geçer. Hata kaydına yalnız `databaseErrorOf` çıktısı yazılır, Drizzle ve `pg` mesajları sorgu değeri ve host taşır.
- Tahta, sıra, zar ve kural sürümünün tek kaynağı `matches.state`. `phase`, `turn` ve `rules_version` ondan üretilen sütunlardır. Olay türü ve sahibi de `payload` alanından üretilir.
- Olaylar yalnız eklenir. Maç `replayMatch` ile olaylardan aynen kurulur. Teslim ve süre aşımı kazanılan puan türünü de taşıyan olaylardır.
- Tek aktif maç kuralı `match_players` üzerindeki kısmi benzersiz indekstedir. `player_slots` kullanıcının tek yeridir ve yalnız kendi aktif kaydını gösterebilir. Bekleyiş veya maç kapanmadan önce aynı işlemde silinir.
- Uygulama `sedef_uygulama` yetkisiyle çalışır, şema değiştiremez. Koltuk, olay ve makbuz satırlarını değiştiremez.
- İstatistik için ayrı sayaç yok, biten maçlardan hesaplanır. Oda kodunun yalnız özeti saklanır.
- Migration hiçbir derleme veya deploy adımına bağlı değildir. Hedef elle yazılır, tanınmayan nesne varsa yazma durur. Kurulum sırası `docs/VERITABANI.md`.

## Maç sunucusu

- İstemci yalnız niyet gönderir: `roll`, `submitTurn`, `resign`, `checkTimeout`. Her komut rastgele `commandId` ve `expectedRevision` taşır. Zar, tahta, puan veya saat alanı içeren istek 400 alır.
- Sıra sabittir: üyelik, maç kilidi, makbuz, veritabanı saati, sürüm, süre, aşama ve sıra. Karar saf `decide` işlevindedir, yazma tek işlemdedir. Yanıt commit'ten sonra gider.
- Yinelenen komut ve her ret (409, 422) maçın güncel görüntüsünü taşır. İstemci küçük `revision` değerini yok sayar. Makbuz yalnız uygulanan komuta yazılır.
- Maç `startMatch` ile açılır. İki oyuncunun eşleşmesi hazır olmak sayılır, açılış zarları ve ilk süre aynı işlemde yazılır.
- Tur süresi `src/match-policy.ts` içindedir (90 sn). Yalnız sıra el değiştirince yenilenir. Son tarihin kendisi geç sayılır. Geç hamle süre kaybını kaydettirir ve 409 alır.
- Sürekli çalışan zamanlayıcı yoktur. Görünür istemci `checkTimeout` yollar, yeni eşleşme isteği önce `settleOverdue` çağırır. GET hiçbir şey yazmaz.
- Teslim olan veya süresi dolan taraf hiç pul toplamadıysa mars, topladıysa normal kaybeder. Katmerli mars yalnız tahtada biten elde verilir.
- Olmayan maç ile başkasının maçı aynı 404 yanıtını alır. Görüntüde kullanıcı kimliği ve e-posta yoktur. İstemciye son tarih değil kalan milisaniye gider.
- Görüntü son atışı da taşır (`roll`). Arada sürüm kaçıran ekran, oynanmış turun zarını buradan bilir.

## Lobi ve eşleşme

- Oyuncunun tek yeri (`idle`, `queue`, `room`, `match`) `player_slots` kaydıdır, ekranı da o belirler. Yer değiştiren her işlem `lockPlayers` ile profil satırlarını kimlik sırasıyla kilitler.
- Hızlı eşleşme havuzu tek danışma kilidiyle sıraya girer, kilit sırası havuz sonra oyunculardır. En eski geçerli bekleyen seçilir ve kilitten sonra yeniden denetlenir.
- Süreler `src/lobby-policy.ts` içindedir. Kuyruk kaydı 30 sn yaşar ve görünür ekran yeniler. Süresi dolan kayıt dirilmez, oyuncu yeniden arar.
- İptal yanıtı oyuncunun gerçek yeridir. O anda maç başladıysa `match` döner ve ekran masaya geçer.
- Davet kodu 18 işaretten 8 hanedir, harfleri Latin ve Kiril'de aynı görünür. 10 dakika geçerli ve tek kullanımlıktır. Yalnız HMAC özeti saklanır, bu yüzden kodu yalnız odayı açan sekme gösterebilir.
- Davet bağlantısı `/davet#KOD` biçimindedir. Kod sunucuya yalnız katılma isteğinin gövdesinde gider. Sekme deposuna alınıp adresten silinir. Giriş ve profil aynı adreste bittiği için yönlendirme parametresi yoktur.
- Rövanş isteği 10 sn tazedir ve yalnız sonuç ekranı açıkken yenilenir. İki istek de tazeyse ve iki oyuncu da boştaysa tek maç açılır (`rematch_of` benzersiz), renkler değişir.
- Oyuncuya maç daveti de bir odadır (`rooms`): kod yerine çağrılan oyuncuyu (`guest_id`) taşır, ikisinden yalnız biri dolu olur. Arkadaş olmayana da atılır, 5 dakika geçerlidir. Masadaki oyuncu davet edilemez, maç sırasında kutuda davet düğmesi yoktur.
- Karşılıklı davet kabul sayılır ve maçı başlatır. Ret ile süre sonu davet edene aynı sözle bildirilir. Davet bildirim ve telefon bildirimiyle gider, e-posta gitmez. Sınır 10 dakikada 30 davet, aynı kişiye 5.
- Bilinen eksik: oda sahibi veya davet eden uygulamayı kapatırsa karşı taraf yine oturabilir ve sahibinin tur süresi işler.

## Antrenman

- Bilgisayara karşı el bütünüyle telefonda döner, sunucuya gitmez ve saklanmaz. Puan, altın, sandık ve geçmişe yazılmaz. Sunucu otoritesi yalnız iki oyunculu maç içindir, antrenman sonucu hiçbir ödüle bağlanamaz.
- Sayfa yenilenirse el kaybolur. Süren maçı olan oyuncu antrenmana oturamaz. Kuyrukta beklerken düğme görünmez.
- Zorluk tek değerlendirmenin üstüne eklenen rastgele paydır: kolay 70, orta 25, zor 0 adım. Zor ayrıca en iyi 4 adayda rakibin 21 zarına bakar. Payı değiştiren `tests/play/bilgisayar.test.ts` içindeki güç sırasını korur.
- Bilgisayar da oyuncuyla aynı yasal turlardan seçer ve zarı aynı kaynaktan gelir, hiçbir düzeyde gelecek zarı görmez.
- Bilgisayar ancak sahne durunca (`onSettled`) oynar, hareketler üst üste binmez.

## Canlı eşitleme

- Durum yalnız oturumla korunan HTTP uçlarından okunur. Bildirim tahta taşımaz, "yenisi var" der. Bu yüzden kayıp, geç veya yinelenen bildirim yanlış tahta gösteremez.
- Her ekranın tek akışı vardır (`createFeed`, `useFeed`): `subscribe`, `unsubscribe`, `resync`. Aynı anda tek istek yürür, gizli sekmede durur, hata olunca bekleme 1 saniyeden 30 saniyeye katlanır. Süreler `src/live/policy.ts` içindedir.
- `GET /api/matches/{id}?after=N&ikram=K&soz=S` değişiklik yoksa yalnız sürüm ve kalan süreyi döner. `K` ekranın bildiği ikram, `S` söz sayısıdır. İkram ve söz maçın sürümünü artırmaz. En çok dört olay geride kalan ekran aradaki olayları alıp oynatır, daha gerideki son duruma sessizce geçer.
- Ekran kaydedilmiş sürümleri `Playback` ile sırayla gösterir, komutlar her zaman bilinen son sürümle gider. Arka plandan dönüşte zar, pul ve ses oynatılmaz.
- Yanıtı gelmeyen komut sekme deposunda durur ve aynı kimlikle yeniden sorulur, sayfa yenilense de. Akıbeti belli olmadan ve bağlantı yokken yeni karar alınmaz.
- Sunucu Ably'yi paket kullanmadan çağırır: JWT imzası ve tek HTTP yayını. Yayın commit'ten sonra `after` ile gider, 2 saniyeyle sınırlıdır, hatası yalnız türüyle loglanır.
- Kanal izni 15 dakikalıktır ve yalnız tek kanalı dinletir. Maç kanalında koltuk aranır, oyuncu kanalının adı kimliğin özetidir.
- Ölçümler, maliyet ve kurulum `docs/CANLI.md`.

## Maç ekranı

- Üst satır rakibin, alt satır oyuncunundur. Süre, sırası gelenin satırında durur. Kırık ve toplanan pul sayısı yalnız sıfırdan büyükse adın altında, simgesi ve erişilebilir adıyla görünür.
- Zarlar her zaman alt satırdadır. Rakibin attığı zarı durum satırı yazıyla da söyler, renk tek ayırıcı değildir.
- Süre göstergesi karar vermez. Her yanıttaki kalan süreyle eşlenir, aynı sürümde en erken bitiş geçerlidir. Arka plandan dönünce yeniden kurulur. Süre aşımına yalnız sunucu karar verir.
- Pas sunucuda kendiliğinden geçer. Ekran nedenini yazar ve sıradaki kareden önce en az 1,2 saniye tutar.
- Rakibin hamlesi, sunucunun olayındaki adımlarla ve aynı motorla sırayla oynar. Adımlar tahtaya uymazsa yol uydurulmaz, son tahtaya geçilir.
- Bağlantı üç durumludur. Zayıf: yanıt üç saniyeyi geçti veya tek istek kayboldu, oyun sürer. Kopuk: üst üste yanıt yok, yeni karar kapanır, taslak durur. Oturum kapandıysa giriş aynı adreste açılır.
- Girişi yeni biten oyuncunun süren maçı varsa lobide durmadan masasına geçer. Lobiye kendi isteğiyle dönen oyuncu orada kalır.
- Lobiye çıkmak maçı bitirmez. Teslim menüde ayrı eylemdir ve puanı söyleyen bir onay ister. Onay sırasında rakip oynadıysa teslim yeni sürümle kendiliğinden yinelenir.
- Maç geçmişi `GET /api/matches?after=ID` ile onar onar gelir. Sınır son görülen maçtır, başkasının maçı sınır olamaz. Yanıtta e-posta ve kullanıcı kimliği yoktur.

## Puan, altın ve ikramlar

- Katsayılar `src/play/rewards.ts` içinde tek yerdedir. Kapı 3, çift zar 5, kırılan pul 8, ilk toplanan pul 12, sonraki her pul 2. Galibiyet normal 50, mars 80, katmerli 120 puan. Altını yalnız kazanan alır: 50, 100, 150.
- Kazancı olaydan `gainsOf` bulur. Sunucu puanı bununla yazar, ekran animasyonunu aynı işlevle seçer. İstemciden puan veya altın alınmaz.
- Kapı turun sonunda sayılır, tur içinde açılıp kapanan hane puan vermez. Kırma, rakibin tek puluna basmaktır.
- Kazanç maç bitince cüzdana geçer. Sekiz olaya kadar biten maç (açılış ve ikişer tur) hiçbir şey kazandırmaz, hemen teslim olarak altın toplanamaz. Bu sistemden önceki maçlar sayılmaz, herkes 0 altınla başlar.
- Masada adın yanında genel puan yazar, bu maçın puanı değil. Sunucu maçtan önceki puanı `base` olarak verir, ekran maçta kazanılanı `totalPoints` ile ekler. Sekiz olaya kadar biten maçta yalnız `base` kalır. Maç sonu satırı bu maçın kazancını ayrıca söyler.
- Oyuncu profili masada, geçmişte, arkadaşlarda, sıralamada ve bildirimlerde aynı kutudur ve yalnız bakılan oyuncuyu gösterir, kendi sayılarımız yanında durmaz. Sıra, maç, galibiyet ve son beş sonuç `GET /api/oyuncular?ad=` ile her üyeye gelir, oyuncu benzersiz adıyla bulunur. Süren maç sayılmaz, en yeni sonuç soldadır.
- Fiyatlar `src/shop.ts` içindedir, istek yalnız ürünü söyler. Altın tek koşullu yazmayla düşer, bakiye eksiye inmez. Alınan ürün kalıcıdır, yinelenen istek ikinci kez altın düşmez. Takılacak ürünün alınmış olduğunu veritabanı da denetler.
- İkram yalnız o maçın masasında durur, `commandId` aynı siparişi bir kez işler. İkram maçın olayı değildir, zarı, sırayı ve süreyi etkilemez.
- Her oyuncunun önünde üç ikram yeri ve ayrı bir nargile yeri vardır. Yer dolunca en eski ikramın yerine yenisi gelir, nargile yalnız nargilenin yerine geçer. Kalkacak ikramı menü siparişten önce söyler.
- İkram rakibe de gönderilebilir. Altını gönderen öder, ikram rakibin önüne iner ve aynı yer kuralına uyar. Menüdeki işaret kutusu her siparişten sonra kapanır. İstemci yeni ikramı masadaki sayıdan değil sipariş sırasından (`ordersOf`) anlar.
- İkramlar ekrana göre tahtanın önüne ve arkasına veya soluna dizilir. Kadraj ikramları da içine alır. Azaltılmış harekette düşmeden belirir, kazanç yalnız yazıyla bildirilir.
- Pul ve zar takımı iki rengi birlikte getirir, oyuncu hangi renge düşerse masada o görünür. Takımı iki oyuncu da görür. Açık ve koyu taraf her takımda ayrılır, zar beneği iki renkte de okunur, bunu test korur.
- Zar izi süstür: zarın önceden bilinen yolundan hesaplanır, durum biriktirmez, atışı geciktirmez ve azaltılmış harekette çizilmez. Dükkândaki canlı atış ve canlı pul hamleleri aynı sahne kodudur, sonucu ve yolu sabit listeden gelir.
- Pul izi de süstür: takımı olan taraf için uçuşun bilinen yolundan, sürüklerken parmağın son yolundan çizilir. Pulun hızını ve hamle sırasını değiştirmez, sönünce çizim durur, azaltılmış harekette çizilmez. Işık yalnız renge eklenir, tuvalin saydamlığına dokunmaz.
- Tahta takımı çerçeveyi, zemini ve haneleri değiştirir, ölçü ve oyun aynı kalır. Masada tek tahta çizilir: yalnız bir tarafın özel tahtası varsa iki oyuncu da onu görür, ikisinin de varsa herkes kendininkini, hiçbirinin yoksa varsayılanı görür (`boardSeenBy`, `src/shop.ts`). Haneler ve 8 pul takımı her tahtada parlaklıkla ayrılır, bunu test korur.
- Tahtada pul öne çıkar, süs geri durur. Hane düz renktir, üstünde ince kenar çizgisi ve en çok bir ton üstüne ton süs olur (`quietPoint`, `src/scene/board-sets.ts`). Süsün kontrast sınırını test korur. Tema rengini çerçeve, zemin ve madalyon taşır.
- Dükkân listesinde yalnız resim durur, canlı çizim yalnız açık zar, pul veya tahta kutusundadır. Tahta kutusu oyuncunun kendi pullarıyla bir kez döner ve durur. Tarayıcının sınırlı 3D bağlamı böylece masaya kalır.
- Çerçeve ve isim efekti CSS'tir, şekilli çerçevenin çizimi `public/frames/` içindedir, kimlikleri yerel katalogdadır. Hareket `prefers-reduced-motion` ile durur, ad her efektte düz yazı olarak okunur.

## Günlük sandık
- Her oyuncu günde bir sandık açar. Gün Türkiye saatiyle gece yarısı değişir, günü ve hediyeyi sunucu belirler (`src/daily.ts`, `src/server/daily`). Yinelenen veya eşzamanlı istek aynı hediyeyi döndürür, gün başına tek satırı birincil anahtar korur.
- Yedi günlük döngü: 20, 30, 10 ve süs, 40, 10 ve pul ya da zar takımı, 80, 100 ve büyük sürpriz. Ürün yalnız oyuncuda olmayanlardan kurayla çıkar, hepsi varsa yerine 60, 100 veya 200 altın gelir. Kaçan gün seriyi baştan başlatır.
- Seri, üst çubukta zil ile profil arasındaki alev düğmesindedir. Kutu boştaki lobide günde bir kez kendiliğinden açılır, sonra yalnız düğmeyle. Hatırlatma cihazda tutulur, hak sunucudadır.
- Sandık sahnesi yalnız kutu açılınca iner ve sonuç üretmez. Hediye adı sahne yerine oturunca yazılır, azaltılmış harekette tek kare çizilir, 3D açılamazsa sandığın resmi kalır.

## Hazır sözler

- Katalog `src/says.ts` içindedir: 12 söz, 10 hareketli ifade. Sunucu yalnız kimlik alır ve saklar, serbest metin reddedilir. Söz okuyanın dilinde görünür.
- Her koltuğun `match_says` içinde tek satırı vardır, geçmiş tutulmaz. Söz maçın olayı değildir, maçı kilitlemez, sırayı ve süreyi etkilemez. Biten maçta da gönderilir.
- İki söz arasında 5 saniye geçer. Süre yazmanın koşuludur, aynı anda gelen iki istekten yalnız biri geçer. Düğmedeki sayaç yalnız gösterir.
- Kendi sözü avatarının üstünde, rakibinki fotoğrafının ve adının altında 4,5 saniye durur ve `balon` sesiyle çıkar. Alçak yatay ekranda iki profil alt alta olduğu için balon avatarın soluna açılır. Balon dokunuşu geçirir.
- Ekran açılırken bilinen veya 12 saniyeden eski söz balon açmaz. Kendi sözü de sunucudan dönünce görünür.
- İfadelerin çizimi `scripts/marka/ifadeler.mjs` içindedir, `pnpm marka` üretir. Azaltılmış harekette `-sabit` eşi gösterilir, balon oynamaz.

## Arkadaşlık

- İki oyuncu arasında tek satır vardır (`friendships`), yönü isteği gönderendir. Karşılıklı istek kabul sayılır. Ret, geri çekme ve çıkarma satırı siler, karşı tarafa söylenmez.
- İstek iki yoldan gider: oyuncu adını yazarak veya oyuncunun profil kutusundan. Ad aramasında liste veya öneri çıkmaz, yalnız tam ad eşleşir.
- İstemciye arkadaşlığın kimliği gider, kullanıcı kimliği ve e-posta gitmez. Listedekilerin puanı görünür, sıralamada da herkese açıktır.
- Bildirimler lobide ve Profilim'de sağ üstteki zilden açılan paneldedir, sayı zilin içinde yazar. Ayrı tablo yoktur, liste `friendships` satırlarından çıkar: bekleyen istekler ve son 30 günde kabul edilen isteklerim, en çok 50 satır. İstek yanıtlanana kadar, kabul haberi panel açılana kadar (`seen_at`) sayılır.
- Sağdan kayan panel `Sheet`'in `side` biçimidir, bildirimler ve ayarlar bunu kullanır. Kapanış `closeSheet` ile olur: panel önce kayar, sonra kapanır, çünkü CSS'in `allow-discrete` geçişi WebKit'te çalışmaz. `Sheet` kendi formunu taşımaz, içine profil formu girer.
- Anlık haber içerik taşımaz, lobi ve Arkadaşlarım bölümü durumu uçtan yeniden okur. Masadaki oyuncu bölünmez, isteği lobiye dönünce görür. Oyun kapalıyken haberi telefon bildirimi ve e-posta verir.
- İstek e-postası alıcının dilinde ve onay e-postasının şablonuyla (`src/server/mail/letter.ts`) yanıttan sonra gider. Posta giderken sorun çıkarsa istek yine durur.
- Sınırlar günlüktür: üye başına 30 istek, aynı kişiye 3 istek ve 1 e-posta, alıcı başına 10 e-posta, toplam 200 istek e-postası. Gmail'in günlük 500 hakkı giriş kodlarıyla ortaktır.

## PWA ve telefon

- Telefon bildirimi tarayıcının kendi yoludur (Web Push). Gönderici `node:crypto` ile yazıldı ve RFC 8291 örneğiyle sınanır, ek paket ve üçüncü taraf hesabı yoktur. Anahtar yoksa özellik görünmez.
- Bildirim kaydı kullanıcıya değil oturuma bağlıdır, çıkan oyuncunun telefonu çalmaz. İzin yalnız oyuncu dokununca sorulur. Sunucu yalnız bilinen bildirim adreslerine istek atar.
- Servis çalışanı yalnız `src/pwa/policy.ts` listesindeki genel dosyaları ve yazı tiplerini saklar. HTML, RSC, API ve oyuncu verisi hiçbir zaman saklanmaz. Hazır bir PWA paketi kullanılmaz.
- Yeni sürüm kendiliğinden devreye girmez ve süren maçta duyurulmaz. Oyuncu maç bitince veya lobide yeniler.
- Kurulum yalnız destekleyen tarayıcıda, lobide sessiz bir bağlantıdır. Oyuna giriş şartı değildir.
- Çıkış, sekmedeki bütün oyuncu kayıtlarını siler ve sayfayı baştan yükler. Yeni sekme deposu `createTabStore` ile açılır, böylece bu silmeye kendiliğinden girer.
- Varsayılan masa 3D'dir. 3D açılamayan cihaz aynı taslak, düğme ve sunucu akışıyla sade tahtada oynar.
- Ayrıntı, sürüm akışı ve gerçek telefon listesi `docs/PWA.md`.

## Yayın

- Vercel Preview yalnız `PREVIEW_DATABASE_URL` açar. `DATABASE_URL` bütün ortamlara girilmiş olsa bile canlı veritabanı Preview'dan görülmez.
- Fonksiyon bölgesi `vercel.json` içinde `fra1`, çünkü Neon `eu-central-1` bölgesinde. Migration derlemede veya açılışta çalışmaz. Adımlar `docs/DEPLOY.md`.

## Güvenlik ve başarım

- İçerik güvenlik kuralı `src/security.ts` içindedir, `src/proxy.ts` her sayfaya tek kullanımlık betik izni verir. Satır içi biçim ve betik kapalıdır, bu yüzden sunucuda çizilen öğeye `style` yazılmaz. Yerel görseller `next/image` değil `src/ui/picture.tsx` ile çizilir.
- Ably adresleri kurala yalnız `ABLY_API_KEY` varken girer. Paket yükselince test adres farkını yakalar.
- Sayfa, veriyi `src/server/page.ts` içindeki `read` ile okur. Aksi hâlde Next, sorgunun değerlerini ve oturum belirtecini loga yazar.
- Çizim kalitesi cihaz adına göre değil, ölçülen kare süresine göre `src/scene/quality.ts` ile iner. Değişim yalnız hareket bitince olur.
- Masa açılırken gizli zar, rozet ve ışık da bir kez çizilir. Yeni bir malzeme eklenince oyun sırasında derlenmediğini test denetler.
- Ölçümler `pnpm olcum`, sonuçlar ve eksik cihazlar `docs/QA.md`.

## Üyelik

- Better Auth'ın HTTP uçları yayında yoktur, `/api/auth/*` 404 döner. Beş dar rota (`/api/giris/kod`, `/api/kayit`, `/api/giris`, `/api/oturum`, `/api/profil`) onu sunucudan çağırır. Origin, istek sınırı ve yanıt süzme bu yüzden tek yerdedir.
- Oturum belirteci yalnız HttpOnly çerezdedir, yanıt gövdesinde dönmez. 30 gün geçerlidir, kullanıldıkça günde bir uzar. Kod HMAC ile saklanır.
- Üyelik isteyen sayfa içeriğini `Gate` içine koyar. Sunucuda üyelik isteyen her işlem `requirePlayer` ile başlar, profil bitmeden 403 döner.
- Rakibe açık alanlar yalnız ad, avatar, takılı çerçeve, isim efekti ve dildir. Sıralama ayrıca puanı gösterir. Aynı maçtaki iki oyuncu birbirinin puanını, sırasını, maç ve galibiyet sayısını ve son beş sonucunu da görür. Rakibin altını ve ürünleri görünmez. E-posta profil türünde yer almaz.
- Onay e-postası hesabın dilinde gider (`profiles.locale`). Kayıtsız adreste kayıt ekranının dili, o da yoksa tarayıcı dili geçer. Yanıt iki durumda aynıdır. Ses tercihi cihazda kalır.
- E-posta bağlantı ve uzak görsel taşımaz. Hareketli logo iletiye gömülüdür (`cid:`), okunamazsa kod logosuz gider. Kod tek parça metindir, görsele yazılmaz. Logo 12 tur döner ve tam görüntüde durur.
- Kodlar kişisel bir Gmail hesabından uygulama şifresiyle gider (`nodemailer`). Alan adı istemez, günde 500 e-posta sınırı vardır. Gönderici tek dosyadadır, sağlayıcı değişirse yalnız `mailer.ts` değişir.
- Politika, kurulum ve ad normalizasyonu `docs/HESAP.md`.

## Sır yönetimi

Paylaşılan eski bağlantıyı kullanma. Neon rolünün parolası yenilendikten sonra bağlantıları yalnız gizli ortam değişkenlerinden al. Başlangıç şablonunda gerçek sunucu, kullanıcı ve parola bulunmaz.
