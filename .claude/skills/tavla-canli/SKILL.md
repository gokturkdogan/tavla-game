---
name: tavla-canli
description: Canlı Neon veritabanı işleri. Kullanıcı migration uygulanmasını, bir oyuncuya altın verilmesini, verilerin silinmesini veya yayının denetlenmesini açıkça isteyince kullan.
---
Yalnız kullanıcının bu konuşmada açıkça istediği işi yap. E-posta, bağlantı adresi ve anahtar değerini yanıta veya belgeye yazma. `.env.local` dosyasını açma, komutlar onu kendileri okur.

**Migration**
1. `pnpm -s db:preflight`. Sorun bildirirse dur ve söyle.
2. Bekleyen SQL dosyalarını oku. Yalnız ekleme yapıyorsa ve kullanıcı uygulanmasını istediyse bir kez `pnpm -s db:migrate canli`. Silen, yeniden adlandıran veya var olan satırı bozabilecek SQL'de önce etkisini söyle ve onay al.
3. `pnpm -s db:preflight` 0 bekliyor demeli. Sıra hep önce veritabanı, sonra kod: bekleyen varken kod gönderildiyse lobi ve profil açılmaz.

**Altın verme**
1. `pnpm -s db:altin <e-posta> <miktar>` yalnız okur, oyuncu adını ve bakiyeyi gösterir.
2. Tek hesap bulunduysa ve miktar istenenle aynıysa çıktının verdiği `--yaz <bakiye>` ile yinele. Zaman aşımında yeniden yazma, önce 1. adımla bakiyeye bak.

**Veri silme**
Geri dönüşü yoktur. Önce salt okunur işlemde tablo başına satır sayısını göster, neyin silinip neyin kalacağını yaz ve onay al. Sonra tek işlemde yalnız satırları sil. Şema, yetki ve `drizzle` şeması kalır. Bitince sayıları yeniden göster.

**Yayın denetimi** docs/DEPLOY.md içindeki "Yayından sonra" listesiyle yapılır. Canlı adres yoksa kullanıcıdan iste.

Bitince docs/STATE.md içindeki "Kullanıcı yapacak" ve "Yayın" satırlarını güncelle.
