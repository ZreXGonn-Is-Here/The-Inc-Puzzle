# MAZE 50

**MAZE 50** adalah petualangan teka-teki platformer 2D berbasis HTML Canvas, CSS, dan JavaScript. Versi web tidak memerlukan Godot.

## Mainkan
https://zrexgonn-is-here.github.io/The-Inc-Puzzle/

Game dirancang untuk **landscape / horizontal** pada HP. Putar perangkat sebelum bermain.

## Kontrol
- **A / D** atau **← / →**: bergerak.
- **Spasi**: melompat.
- **E / Enter**: berinteraksi.
- Tombol layar: tersedia untuk HP.

## Fitur
- Lima tingkat kesulitan dan 50 nomor ruangan yang diacak.
- Enam pola teka-teki: pecahan cahaya, dua segel, batu/pelat tekanan, kunci, tiga katup air, dan altar matahari.
- Efek visual, suara sederhana, timer, jeda, dan progres lokal.
- Fondasi multiplayer: akun email, Room ID 6 karakter, maksimal 8 pemain, daftar pemain/presence, posisi pemain realtime, dan chat ruang.

## Aktifkan multiplayer (wajib konfigurasi Firebase)
1. Buat proyek di Firebase Console: https://console.firebase.google.com/
2. Tambahkan aplikasi Web dan salin objek konfigurasi Firebase.
3. Isi nilai di `firebase-config.js` (apiKey, authDomain, databaseURL, projectId, storageBucket, messagingSenderId, appId).
4. Firebase Authentication → Sign-in method → aktifkan **Email/Password**.
5. Realtime Database → Create Database.
6. Realtime Database → Rules → salin isi file `database.rules.json`, lalu Publish.
7. Deploy ulang GitHub Pages. Setelah itu buka menu **MULTIPLAYER** untuk daftar/masuk, buat ruang, atau gabung menggunakan Room ID.

**Penting:** `firebase-config.js` di repositori saat ini adalah template kosong. Multiplayer tidak akan tersambung sebelum konfigurasi proyek milik pemilik game dimasukkan. Firebase Web API key bukan kata sandi admin, tetapi rules database tetap wajib dipasang dengan benar. Jangan pernah memasukkan service-account private key ke website.

## Batasan multiplayer saat ini
Pemain dalam satu ruang memakai urutan ruangan yang sama dan dapat melihat posisi/presence serta chat satu sama lain. Kemajuan teka-teki dan penyelesaian ruangan masih lokal per pemain; mekanisme puzzle kooperatif yang benar-benar berbagi status dan sinkronisasi timer masih tahap berikutnya. Prototipe ini belum diuji dengan beberapa perangkat secara langsung.

## Berkas penting
- `index.html` — game, antarmuka landscape, dan arena.
- `multiplayer.js` — Firebase Auth, ruang, daftar pemain, sinkronisasi posisi, dan chat.
- `firebase-config.js` — tempat mengisi konfigurasi Firebase Web.
- `database.rules.json` — aturan awal Realtime Database.
- `project.godot`, `scenes/`, `scripts/` — eksperimen Godot awal.
