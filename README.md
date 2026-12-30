# Dehir Emlak

React ve Vite ile hazırlanmış vitrin ve ofis paneli. Django REST Framework oturumları ve erişim denetimini yönetir. PostgreSQL ilanları, fotoğrafları, talepleri ve geçmişi saklar.

## Vercel deneme ortamı

[Site](https://dehir-emlak.vercel.app), [ilanlar](https://dehir-emlak.vercel.app/ilanlar) ve [panel](https://dehir-emlak.vercel.app/admin) aynı alan adını kullanır. GitHub ana dalındaki değişiklikler Vercel'e dağıtılır. Gerçek ofis verisi yerel PostgreSQL'de kalır. Deneme veritabanı bağımsızdır.

- Vite statik dosyaları sunar. Vercel, API ve ilan detaylarını Django WSGI uygulamasına iletir. Derlemede üretilen HTML, ilan görünürlüğü denetiminden sonra kullanıcıya gönderilir. Gizli kayıtlar ve ilgili fotoğraflar ziyaretçilere 404 döner.
- Vercel Production ortamında Neon'un `DATABASE_URL` değeri, rastgele `DJANGO_SECRET_KEY` ve `DJANGO_ALLOWED_HOSTS` bulunmalıdır. Bu bilgileri tarayıcıya açmayın. Bağlantısı olmayan ön izlemelerde yazma işlemleri kapalıdır. Kimlik bilgilerini Git'e eklemeyin.
- Şema değişirken dağıtımdan önce güvenilen bir makinede doğrudan Neon bağlantısını `DATABASE_URL` olarak tanımlayın. `DEHIR_SKIP_ARCHIVE=1` ve sunucu anahtarıyla `python manage.py migrate --noinput` çalıştırın. Uygulama hizmeti havuzlu bağlantıyı kullanabilir. Uygulanmış göçler için bu adımın tekrarına gerek yoktur.
- Fotoğraflar tarayıcıda küçültülür ve tek tek yüklenir. Dosya başına ilk seçim sınırı 12 MB, işlenmiş yükleme sınırı 4 MB, kayıt başına sınır 20 fotoğraftır. Henüz kaydedilmemiş dosyalar bir saat sonra geçersiz olur ve sonraki yüklemede temizlenir. Geçici yüklemeler yedeğe girmez.
- `/api/health` çalışır durumda 200 döner. Bu kontrolün ardından gizli pencerede `/admin`, `/ilanlar` ve `/api/listings` adreslerini açın. Oturumsuz `/api/admin/listings` isteğinde 403 beklenir.
- Yayın hatasında Vercel'in önceki çalışan dağıtımını geri alın. Uygulama geri dönüşü veritabanını değiştirmez. Şema değişikliklerinden önce ayrı bir yedek alın.

## Bu bilgisayarda kullanım

- [Ana sayfa](http://127.0.0.1:8000/), [ilanlar](http://127.0.0.1:8000/ilanlar) ve [yönetim paneli](http://127.0.0.1:8000/admin) yerel kullanıcı oturumunda çalışır.
- İlk yönetici bilgileri `~/.local/share/dehir-emlak/ilk-giris.txt` dosyasındadır. İlk girişten sonra **Hesap** ekranında parolayı değiştirin. Dosya otomatik güncellenmez.
- **Portföy → Yeni ilan** kaydı gizli açar. Başlık girerek kaydedebilirsiniz. İlanın **Ofis bilgileri** bölümüne mülk sahibini, özel notları ve takip tarihini ekleyin. Bu bölüm sadece yöneticiye açıktır.
- **Yayında** durumunu seçtiğinizde alan, fiyat, mahalle, açıklama, fotoğraf ve yetki bitiş tarihi gerekir. Ön izlemede metin ve görselleri kontrol edip onaylayın. Tarih Türkiye saatine göre son günün sonuna kadar geçerlidir. **Gizli** seçip kaydetmek ziyaretçi erişimini kapatır. Önceden indirilmiş kopyalar veya üçüncü taraf sitelerdeki kayıtlar uygulamanın denetimi dışındadır.
- **Özet** ekranında arama tarihleri, 60 gündür güncellenmeyen kayıtlar ve yetkisi yedi gün içinde bitecek kayıtlar görünür. Hatırlatmalar panel içindedir.
- **Talepler** ekranı tür, işlem, ilçe, alan ve bütçeye göre gizli ve yayındaki kayıtları eşleştirir. Müşteriye otomatik mesaj gönderilmez. **Harita** için enlem ve boylam girin. Harita altlığı OpenStreetMap üzerinden yüklenir.
- **Rapor** ekranı satılan ve kiralanan kayıtların fiyatlarını ve kaydedilmiş komisyonlarını toplar. Yayındaki ilan detayından tarayıcının yazdırma penceresiyle PDF oluşturabilirsiniz.

## Yerel hizmetler ve geliştirme

Bu makinede `deploy/` altındaki systemd kullanıcı birimleri kuruldu. PostgreSQL 18 yalnızca kullanıcıya özel Unix soketini dinler. Gunicorn uygulamayı ve derlenmiş arayüzü aynı adresten sunar.

```bash
systemctl --user status dehir-web dehir-postgres dehir-backup.timer
npm run dev
```

Vite geliştirme sunucusu API isteklerini 8000 numaralı porta yollar. Değişiklikleri yerel hizmete almak için aşağıdaki komutları proje dizininde çalıştırın.

```bash
npm run build
.venv/bin/python manage.py migrate
systemctl --user restart dehir-web
```

## Yeni kurulum

Python 3.14 ve Node.js 26 ile test edildi. PostgreSQL'de boş bir veritabanı ve erişim yetkisi tanımlayın. Bağlantı ayarları için `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` ve gerekirse `PGPASSWORD` kullanılır. Varsayılan veritabanı `dehir`, varsayılan soket dizini `~/.local/share/dehir-emlak`. Kalıcı, rastgele bir `DJANGO_SECRET_KEY` tanımlayın veya `DEHIR_STATE` dizininde sadece uygulama kullanıcısının okuyabileceği bir `secret` dosyası oluşturun. Bu dizini web kökü dışında tutun.

```bash
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser
.venv/bin/gunicorn --bind 127.0.0.1:8000 --threads 4 --timeout 90 estate.wsgi
```

İlk göç altı eski ilanı arşive ekler. Kurtarılan fotoğraflar bu makinenin veritabanı ve yedeğindedir. Gerçek portföyü başka bir sunucuya taşırken aşağıdaki geri yükleme yolunu kullanın.

Dış erişim için HTTPS sunan ters vekil, `DJANGO_ALLOWED_HOSTS` içinde virgülle ayrılmış alan adları, `DEHIR_HTTPS=1`, kalıcı veritabanı ve yedek alanı ayarlayın. HTTPS bilgisini uygulamaya güvenilir biçimde iletin. API'yi önbelleğe almayın. Yalnızca statik dosyaları yayımlamak paneli çalıştırmaz. Gerçek ilanlar için yetkilendirme, EİDS ve kişisel veri süreçlerini ayrıca kontrol edin. Otomatik EİDS bağlantısı yoktur.

## Yedekleme ve kurtarma

Yerel zamanlayıcı her gün İstanbul saatiyle 03.15'te çalışır. Kullanıcı oturumu kapalıyken kaçırılan çalışma oturum açılınca telafi edilir. `~/.local/share/dehir-emlak/backups/` içindeki günlük dosya yönetici hesabını, fotoğrafları ve ofis kayıtlarını içerir. Aynı gün yeniden çalıştırmak o günün yedeğini yeniler. Yedekleri web dizini dışında tutun. Bu kurulumda yedekler aynı disktedir ve otomatik silinmez.

```bash
.venv/bin/python manage.py snapshot
systemctl --user list-timers dehir-backup.timer
```

Geri yüklemek için **yeni ve boş bir veritabanı** seçin. `DATABASE_URL` ve `POSTGRES_URL` ayarları `PGDATABASE` değerinden önceliklidir. Hedef sunucuyu ve veritabanını doğrulayın. Yalnızca güvenilir uygulama yedeklerini yükleyin. Aşağıdaki komutlar önceden oluşturulmuş boş yerel bir veritabanı içindir.

```bash
(
  unset DATABASE_URL POSTGRES_URL
  export PGDATABASE=dehir_kurtarma DEHIR_SKIP_ARCHIVE=1
  .venv/bin/python manage.py migrate
  .venv/bin/python manage.py restore_portfolio ~/.local/share/dehir-emlak/backups/dehir-YYYY-MM-DD.jsonl.gz
)
```

Neon yedeği alırken doğrudan bağlantı adresini `DATABASE_URL` olarak yalnızca yedekleme işlemi için kullanın ve `DEHIR_STATE` değerini yerel verilerden farklı, güvenli bir dizine atayın. Bu bilgisayarda ilk Neon yedeği `~/.local/share/dehir-emlak/neon/backups/` altındadır. Yerel günlük zamanlayıcı yalnızca yerel verileri kapsar.

## Kendi sunucusuna geçiş

1. Docker Engine ve Compose eklentisi bulunan Linux sunucuda depoyu açın. `.env.example` dosyasını `.env` olarak kopyalayıp erişimi 600 yapın. `DOMAIN` için protokolsüz tek alan adı ve iki farklı güçlü, rastgele gizli değer tanımlayın. DNS kayıtlarını sunucuya yönlendirin.
2. 80 ve 443 numaralı portları açın. İlk başlatmadan önce alan adıyla aynı sertifika adı altında Let's Encrypt sertifikası alın. Nginx, `/etc/letsencrypt/live/<alan-adı>/` içinden sertifikayı okur. Webroot yenilemeleri için `acme/` klasörünü kullanın ve yenileme sonunda Nginx'i yeniden yükleyin.
3. Boş PostgreSQL ve uygulamayı başlatın. Bu kurulum geçmiş ilanları otomatik eklemez. İlk açılışta ya yeni bir yönetici oluşturun ya da tek bir yedeği geri yükleyin. Yedek kullanıcı hesaplarını ve fotoğrafları içerir. Yerel ve Neon yedeklerini aynı veritabanına yüklemeyin.

```bash
mkdir -p acme
docker compose config --quiet
docker compose up -d --build --wait db web
# Boş kurulum için
docker compose exec web python manage.py createsuperuser
# Alternatif olarak boş veritabanına aktarım için üstteki createsuperuser adımını atlayın.
# docker compose cp /guvenli/dehir-YYYY-MM-DD.jsonl.gz web:/tmp/aktarim.jsonl.gz
# docker compose exec -u root web chown dehir:dehir /tmp/aktarim.jsonl.gz
# docker compose exec web python manage.py restore_portfolio /tmp/aktarim.jsonl.gz
docker compose up -d nginx
docker compose ps
```

4. HTTPS üzerinden sağlık kontrolünü, giriş ve çıkışı, ilan düzenlemeyi ve gizli fotoğraf erişimini doğrulayın. Hesap bölümünden taşınan parolayı değiştirin. Eski ortamı doğrulama bitene kadar koruyun.
5. `docker compose exec -T web python manage.py snapshot` ile yedek alın. Sunucuda günlük zamanlayıcı tanımlayın. `docker compose cp web:/var/lib/dehir/backups/. /guvenli/yedekler/` ile yedekleri dışarı alıp ayrı bir diskte koruyun. Kalıcı veriler `postgres` ve `state` birimlerindedir.

## Testler

```bash
npm test
.venv/bin/python manage.py test
.venv/bin/python manage.py makemigrations --check --dry-run
```

Django testleri ayrı bir test veritabanı oluşturur. Test kullanıcısının veritabanı oluşturma yetkisi olmalıdır.
