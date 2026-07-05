Setup singkat untuk `set-admin.js`

1. Download service account JSON:
   - Buka Firebase Console → Project settings → Service accounts → Generate new private key
   - Simpan file sebagai `serviceAccountKey.json` di folder proyek (sama level dengan `set-admin.js`).

2. Install dependencies dan jalankan:

```bash
npm init -y
npm install firebase-admin
node set-admin.js user@example.com
# atau berdasarkan uid
node set-admin.js <UID>
```

3. Verifikasi:
   - Buka Firebase Console → Authentication → Users, temukan user dan cek apakah custom claim `admin` ditetapkan.

Catatan keamanan:
- Jangan commit `serviceAccountKey.json` ke repo publik.
- Untuk produksi, jalankan penetapan claim dari server aman atau gunakan Cloud Functions.
