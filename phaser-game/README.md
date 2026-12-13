# MAZE 50 - Phaser prototype

Folder prototype Phaser 3 yang terpisah dari game lama. Belum terhubung ke Firebase atau multiplayer.

## Jalankan di Termux

Dari folder repo:

```bash
cd ~/The-Inc-Puzzle/phaser-game
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`.

## Build

```bash
npm run build
```

Hasil build masuk ke folder `dist/` (tidak ikut Git).

## Kontrol

- WASD / tombol panah untuk bergerak.
- Tombol arah di layar untuk HP.
- Sentuh batu untuk mendorongnya.

Ini masih prototipe dasar. Integrasi Firebase, multiplayer, sistem level, puzzle, dan aset final dikerjakan setelah gerakan serta tabrakan dasar dites.
