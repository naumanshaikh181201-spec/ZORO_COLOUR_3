
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (_req, res) => res.redirect('/master'));
app.get('/master', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'master.html'))
);
app.get('/slave', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'slave.html'))
);

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function roomClients(room) {
  return [...wss.clients].filter(
    c => c.readyState === WebSocket.OPEN && c.room === room
  );
}

function updateDevices(room) {
  const devices = roomClients(room)
    .filter(c => c.role === 'slave')
    .map(c => ({ id: c.deviceId, name: c.deviceName }));

  for (const client of roomClients(room)) {
    if (client.role === 'master') {
      send(client, {
        type: 'devices',
        count: devices.length,
        devices
      });
    }
  }
}

function sendToTargets(room, targetId, payload) {
  for (const client of roomClients(room)) {
    if (
      client.role === 'slave' &&
      (targetId === 'ALL' || client.deviceId === targetId)
    ) {
      send(client, payload);
    }
  }
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'join') {
      const room = String(msg.room || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 24);

      if (!room) {
        return send(ws, {
          type: 'error',
          message: 'Enter a valid room code.'
        });
      }

      ws.room = room;
      ws.role = msg.role === 'master' ? 'master' : 'slave';

      if (ws.role === 'slave') {
        ws.deviceId = String(msg.deviceId || '').slice(0, 100);
        ws.deviceName = String(msg.deviceName || 'PHONE')
          .trim()
          .slice(0, 30);

        if (!ws.deviceId) {
          return send(ws, {
            type: 'error',
            message: 'Phone ID missing. Reconnect.'
          });
        }

        // Close any older connection from this same phone.
        for (const client of wss.clients) {
          if (
            client !== ws &&
            client.room === room &&
            client.role === 'slave' &&
            client.deviceId === ws.deviceId
          ) {
            client.close();
          }
        }
      }

      send(ws, { type: 'joined', role: ws.role });
      updateDevices(room);
      return;
    }

    if (!ws.room || ws.role !== 'master') return;

    const targetId = String(msg.targetId || 'ALL');

    if (msg.type === 'color') {
      const color = /^#[0-9A-F]{6}$/i.test(msg.color)
        ? msg.color.toUpperCase()
        : null;

      if (!color) return;

      const dimmer = Math.max(
        0,
        Math.min(100, Number(msg.dimmer) || 0)
      );

      sendToTargets(ws.room, targetId, {
        type: 'color',
        color,
        dimmer,
        effect: 'solid'
      });

      send(ws, { type: 'sent', message: 'Colour sent.' });

    } else if (msg.type === 'blackout') {
      sendToTargets(ws.room, targetId, {
        type: 'color',
        color: '#000000',
        dimmer: 0,
        effect: 'solid'
      });

      send(ws, { type: 'sent', message: 'Blackout sent.' });

    } else if (msg.type === 'show:start') {
      if (!Array.isArray(msg.cues) || msg.cues.length > 300) {
        return send(ws, {
          type: 'error',
          message: 'Invalid show data.'
        });
      }

      const cues = msg.cues.map(c => ({
        duration: Math.max(
          0.2,
          Math.min(3600, Number(c.duration) || 1)
        ),
        color: /^#[0-9A-F]{6}$/i.test(c.color)
          ? c.color.toUpperCase()
          : '#FFFFFF',
        dimmer: Math.max(
          0,
          Math.min(100, Number(c.dimmer) || 0)
        ),
        effect: [
          'solid',
          'fade',
          'pulse',
          'strobe',
          'gradient',
          'stripes',
          'sweep',
          'crossfade'
        ].includes(c.effect) ? c.effect : 'solid',
        pan: Math.max(
          -180,
          Math.min(180, Number(c.pan) || 0)
        ),
        tilt: Math.max(
          -90,
          Math.min(90, Number(c.tilt) || 0)
        )
      }));

      sendToTargets(ws.room, targetId, {
        type: 'show:start',
        showName: String(msg.showName || 'ZOROLIGHT SHOW').slice(0, 60),
        cues,
        startAt: Date.now() + 1800
      });

      send(ws, {
        type: 'sent',
        message: 'Show broadcast. Starts in 1.8 seconds.'
      });

    } else if (msg.type === 'show:stop') {
      sendToTargets(ws.room, targetId, {
        type: 'show:stop'
      });

      send(ws, {
        type: 'sent',
        message: 'Show stopped.'
      });
    }
  });

  ws.on('close', () => {
    if (ws.room) updateDevices(ws.room);
  });
});

const port = process.env.PORT || 3000;

server.listen(port, () => {
  console.log(`ZOROLIGHT server listening on ${port}`);
});
