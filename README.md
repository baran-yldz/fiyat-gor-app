# Fiyat Gör

Barcode price and stock lookup app for shops with several branches. Scan or type a barcode to see the price and stock in every branch, online or offline.

Designed and developed by Baran Yıldız. This is a cleaned-up demo version. It contains invented sample data only.

## Features

- Barcode scanning with the camera (EAN, UPC, Code 128) or manual entry
- Price and stock per branch
- Offline use: products are cached in SQLite (mobile) or IndexedDB (browser)
- Delta sync: after the first download, only changed products are transferred, page by page
- Two data sources behind one interface: built-in demo data or a Mikro ERP SQL API

## Tech stack

JavaScript, Node.js, Express, Capacitor, SQLite, IndexedDB, Microsoft SQL Server (through the ERP API)

## Run the demo

Requires Node.js 20 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000 and sign in with the key `demo`. Try the barcode `2000000000015` or `2000000000039`.

Run the tests with `npm test`.

## Structure

```
server/
  app.js          API routes and access key check
  validation.js   Checks every value before it can reach a query
  providers/      Data sources: demo and mikro
www/js/
  app.js          UI
  store.js        Local cache (SQLite / IndexedDB)
  sync.js         Full and delta sync
  scanner.js      Camera scanning
test/             API tests
```

## Connect a Mikro ERP

Copy `.env.example` to `.env`, set `DATA_PROVIDER=mikro` and fill in the remaining values. Never commit `.env`.

## Android

Set `API_BASE` in `www/js/config.js` to the address of your backend and add `https://localhost` to `CORS_ORIGINS`. Then:

```bash
npx cap add android
npx cap sync
npx cap open android
```

Camera scanning needs `<uses-permission android:name="android.permission.CAMERA" />` in `AndroidManifest.xml`.

## Third-party code

`www/vendor/html5-qrcode.min.js` is [html5-qrcode](https://github.com/mebjas/html5-qrcode) (Apache 2.0).
