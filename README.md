# Internet Colour Broadcasting Website

This project contains:
- `public/master.html` — laptop colour control website
- `public/slave.html` — smartphone full-screen colour receiver
- `server.js` — small Node.js WebSocket relay server

## Deploy (one-time)

This requires a public host that supports a persistent Node.js process and WebSockets. A static-only host is not enough.

1. Create a GitHub repository and upload all files, preserving the `public` folder.
2. Create a new **Web Service** on a Node.js hosting provider that supports WebSockets (for example Render).
3. Connect the GitHub repository.
4. Set build command: `npm install`
5. Set start command: `npm start`
6. Deploy. The host gives you one HTTPS URL.

## Use

- Master: `https://YOUR-HOST/master.html`
- Phones: `https://YOUR-HOST/slave.html`
- Enter the same room code on every device (default `ZORO-01`).
- Tap Connect master on the laptop and Connect to broadcast on each phone.
- Choose a colour and tap Broadcast colour. Blackout sends black.

The master and all phones must use the same deployed host and room code. Anyone who knows the room code can join that room; choose a hard-to-guess code if privacy matters.

## Run locally for testing

Install Node.js, then in this folder run:
`npm install`
`npm start`

Open `http://localhost:3000/master.html` on the computer. For phone testing on the same Wi-Fi, use the computer's LAN IP and port 3000, and allow the port through the Windows firewall. Local HTTP may be blocked by some mobile browser features; production HTTPS is recommended.

This sends screen colours only. A normal website cannot change the physical colour of a phone's flashlight.
