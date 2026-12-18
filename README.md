# VAULTLINK starter project

## Run locally
1. Install Node.js 18 or newer.
2. Extract this folder and open a terminal inside it.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and optionally add your Telegram bot token and chat ID.
5. Run `npm start`.
6. Visit http://localhost:3000.

Camera access works on `localhost` or on a deployed HTTPS website.

## Verification flow
The visitor sees the camera notice first. Sliding to the end means they agree to the described capture and submission. The browser then asks for camera permission. If allowed, the camera preview remains visible, three frames are captured, and they are uploaded to the server. Telegram receives only a reference notification, never the images.

## Important deployment notes
- This is a starter/demo, not a certified KYC provider or payment processor.
- Do not use it to impersonate a bank, wallet, exchange, or another service.
- Obtain appropriate legal consent and provide a privacy notice, retention period, deletion contact, and access controls before collecting real identity images.
- `private_uploads/` is not served as public static content. Protect the server and storage, restrict administrator access, and implement a documented deletion/retention policy before production.
- Keep `.env` private. Never put the Telegram bot token in frontend JavaScript or commit `.env`.
- Telegram notifications contain only a submission reference. The server does not forward biometric images to Telegram.
- The demo does not actually approve a financial transaction or verify a person's identity.
