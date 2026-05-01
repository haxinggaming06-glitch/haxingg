const express = require('express');
const twilio = require('twilio');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// =============================================
// BURAYA KENDİ BİLGİLERİNİ GİR
// =============================================
const TWILIO_ACCOUNT_SID = 'AC2148d7deecc5615330e9d4959b671e07';
const TWILIO_AUTH_TOKEN  = 'e2deb3874617ba86e181b118ca1f5aaf';
const TWILIO_PHONE       = '+19108282106';
const BENIM_NUMARAM      = '+905332480650'; // BURAYA SENİN NUMARINI GİR
// =============================================

const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

const kodlar = {};
const LOG_DOSYASI = path.join(__dirname, 'log.txt');

function logYaz(mesaj) {
  const zaman = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
  const satir = `[${zaman}] ${mesaj}\n`;
  fs.appendFileSync(LOG_DOSYASI, satir, 'utf8');
  console.log(satir.trim());
}

// Kod gönder
app.post('/kod-gonder', async (req, res) => {
  const { isim, telefon } = req.body;

  if (!isim || !telefon) {
    return res.status(400).json({ hata: 'İsim ve telefon gerekli.' });
  }

  const kod = String(Math.floor(100000 + Math.random() * 900000));

  kodlar[telefon] = {
    kod,
    sonZaman: Date.now() + 5 * 60 * 1000
  };

  try {
    await client.messages.create({
      body: `Merhaba ${isim}! Doğrulama kodunuz: ${kod} (5 dakika geçerli)`,
      from: TWILIO_PHONE,
      to: telefon
    });

    logYaz(`KOD GÖNDERİLDİ | İsim: ${isim} | Telefon: ${telefon} | Kod: ${kod}`);
    res.json({ mesaj: 'Kod gönderildi.' });
  } catch (err) {
    logYaz(`HATA | İsim: ${isim} | Telefon: ${telefon} | Hata: ${err.message}`);
    res.status(500).json({ hata: 'SMS gönderilemedi: ' + err.message });
  }
});

// Kodu doğrula
app.post('/kod-dogrula', (req, res) => {
  const { telefon, kod } = req.body;

  const kayit = kodlar[telefon];

  if (!kayit) {
    logYaz(`DOĞRULAMA BAŞARISIZ | Telefon: ${telefon} | Sebep: Kod bulunamadı`);
    return res.status(400).json({ hata: 'Bu numara için kod bulunamadı.' });
  }

  if (Date.now() > kayit.sonZaman) {
    delete kodlar[telefon];
    logYaz(`DOĞRULAMA BAŞARISIZ | Telefon: ${telefon} | Sebep: Süre doldu`);
    return res.status(400).json({ hata: 'Kodun süresi doldu.' });
  }

  if (kayit.kod !== kod) {
    logYaz(`DOĞRULAMA BAŞARISIZ | Telefon: ${telefon} | Girilen: ${kod} | Doğru: ${kayit.kod}`);
    return res.status(400).json({ hata: 'Kod yanlış.' });
  }

  delete kodlar[telefon];
  logYaz(`DOĞRULAMA BAŞARILI | Telefon: ${telefon}`);
  res.json({ mesaj: 'Doğrulama başarılı!' });
});

// Mesaj gönder (ziyaretçilerden)
app.post('/mesaj-gonder', async (req, res) => {
  const { isim, mesaj } = req.body;

  if (!mesaj || mesaj.trim().length === 0) {
    return res.status(400).json({ hata: 'Mesaj boş olamaz.' });
  }

  const gonderenIsim = isim && isim.trim() ? isim.trim() : 'Anonim';
  const smsMetni = `[İLETİŞİM]\n\nGönderen: ${gonderenIsim}\nMesaj: ${mesaj}`;

  try {
    await client.messages.create({
      body: smsMetni,
      from: TWILIO_PHONE,
      to: BENIM_NUMARAM
    });

    logYaz(`MESAJ GÖNDERİLDİ | Gönderen: ${gonderenIsim} | Mesaj: ${mesaj.substring(0, 50)}...`);
    res.json({ mesaj: 'Mesajın gönderildi!' });
  } catch (err) {
    logYaz(`MESAJ HATASI | Gönderen: ${gonderenIsim} | Hata: ${err.message}`);
    res.status(500).json({ hata: 'Mesaj gönderilemedi: ' + err.message });
  }
});

app.listen(3000, () => {
  logYaz('Sunucu başlatıldı: http://localhost:3000');
});
