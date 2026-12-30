# Dehir Emlak

React ve Vite ile hazırlanmış vitrin ve ofis paneli. Django REST Framework oturumları ve erişim denetimini yönetir. PostgreSQL ilanları, fotoğrafları, talepleri ve geçmişi saklar.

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

Geri yüklemek için **yeni ve boş bir veritabanı** seçin. Aşağıdaki örnekte `dehir_kurtarma` önceden oluşturulmuştur. Yedek zaten eski ilanları içerdiği için ikinci veri göçünü uygulanmış olarak işaretleyin. Dosya adını gerçek tarihe göre değiştirin.

```bash
export PGDATABASE=dehir_kurtarma
.venv/bin/python manage.py migrate estate 0001
.venv/bin/python manage.py migrate estate 0002 --fake
.venv/bin/python manage.py migrate
.venv/bin/python manage.py loaddata ~/.local/share/dehir-emlak/backups/dehir-YYYY-MM-DD.jsonl.gz
```

## Testler

```bash
npm test
.venv/bin/python manage.py test
.venv/bin/python manage.py makemigrations --check --dry-run
```

Django testleri ayrı bir test veritabanı oluşturur. Test kullanıcısının veritabanı oluşturma yetkisi olmalıdır.
