const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const rooms = new Map();

app.use(express.static(path.join(__dirname, "public")));
app.get("/master", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "master.html"))
);

app.get("/slave", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "slave.html"))
);
app.get("/", (_req, res) => res.redirect("/master"));

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function broadcast(room, data, except) {
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN && client.room === room && client !== except) send(client, data);
  }
}
wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const room = String(msg.room || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
    if (!room) return send(ws, { type: "error", message: "Enter a valid room code." });

    if (msg.type === "join") {
      ws.room = room;
      ws.role = msg.role === "master" ? "master" : "slave";
      const roomClients = [...wss.clients].filter(c => c.readyState === WebSocket.OPEN && c.room === room);
      send(ws, { type: "joined", role: ws.role, count: roomClients.length });
      const master = roomClients.find(c => c.role === "master" && c !== ws);
      if (ws.role === "slave" && master) send(ws, { type: "status", connected: true });
      broadcast(room, { type: "devices", count: roomClients.filter(c => c.role === "slave").length });
      return;
    }
    if (ws.room !== room) return;
    if (msg.type === "color" && ws.role === "master") {
      const color = /^#[0-9A-F]{6}$/i.test(msg.color) ? msg.color.toUpperCase() : null;
      if (!color) return;
      const payload = { type: "color", color, updatedAt: Date.now() };
      broadcast(room, payload, ws);
      send(ws, { type: "sent", color });
    } else if (msg.type === "blackout" && ws.role === "master") {
      broadcast(room, { type: "color", color: "#000000", updatedAt: Date.now() }, ws);
      send(ws, { type: "sent", color: "#000000" });
    } else if (msg.type === "ping") send(ws, { type: "pong" });
  });
  ws.on("close", () => {
    if (ws.room) {
      const room = ws.room;
      setTimeout(() => {
        const count = [...wss.clients].filter(c => c.readyState === WebSocket.OPEN && c.room === room && c.role === "slave").length;
        broadcast(room, { type: "devices", count });
      }, 50);
    }
  });
});
const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Colour broadcaster listening on ${port}`));
