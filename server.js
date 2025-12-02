// server.js – Core backend for Docker monitoring app
const express = require('express');
const http = require('http');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Docker = require('dockerode');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ---- Simple in‑memory user store (for demo) ----
const users = [];
// Pre‑create an admin user (username: admin, password: admin123)
(async () => {
  const hash = await bcrypt.hash('admin123', 10);
  users.push({ username: 'admin', passwordHash: hash });
})();

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';
const JWT_EXPIRES = '2h';

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
}

// ---- Auth routes ----
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json({ message: 'Invalid credentials' });
  const token = generateToken({ username });
  res.json({ token });
});

// ---- Docker integration ----
const docker = new Docker({ socketPath: '/var/run/docker.sock' });

// Helper to fetch container list with basic info
async function fetchContainers() {
  const containers = await docker.listContainers({ all: true });
  return containers.map(c => ({
    Id: c.Id,
    Names: c.Names,
    Image: c.Image,
    State: c.State,
    Status: c.Status,
    Ports: c.Ports
  }));
}

// Helper to fetch logs (last 100 lines) for a container
// Helper to fetch logs (last 100 lines) for a container
async function fetchLogs(containerId) {
  const container = docker.getContainer(containerId);
  const logs = await container.logs({
    stdout: true,
    stderr: true,
    tail: 100,
    timestamps: true
  });
  // dockerode returns a Buffer when follow is false
  return logs.toString('utf8');
}

// ---- Socket.io real‑time updates ----
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Authentication error'));
  const payload = verifyToken(token);
  if (!payload) return next(new Error('Invalid token'));
  socket.user = payload;
  next();
});

io.on('connection', async (socket) => {
  console.log(`User ${socket.user.username} connected via Socket.io`);

  // Send initial container list
  socket.emit('containers', await fetchContainers());

  // Periodically push stats (every 5 seconds)
  const interval = setInterval(async () => {
    try {
      const containers = await docker.listContainers({ all: true });
      const statsPromises = containers.map(async c => {
        const cont = docker.getContainer(c.Id);
        const stats = await cont.stats({ stream: false });
        return {
          Id: c.Id,
          CpuPercent: calculateCpuPercent(stats),
          MemoryUsage: stats.memory_stats?.usage || 0,
          MemoryLimit: stats.memory_stats?.limit || 0,
          NetIO: stats.networks ? Object.values(stats.networks).reduce((acc, n) => ({
            rx: acc.rx + (n.rx_bytes || 0),
            tx: acc.tx + (n.tx_bytes || 0)
          }), { rx: 0, tx: 0 }) : { rx: 0, tx: 0 }
        };
      });
      const stats = await Promise.all(statsPromises);
      socket.emit('stats', stats);
    } catch (e) {
      console.error('Error fetching stats', e);
    }
  }, 5000);

  // Listen for log requests from client
  socket.on('request-logs', async (containerId, callback) => {
    try {
      const logs = await fetchLogs(containerId);
      callback({ success: true, logs });
    } catch (err) {
      callback({ success: false, error: err.message });
    }
  });

  socket.on('disconnect', () => {
    clearInterval(interval);
    console.log('Socket disconnected');
  });
});

// Helper to calculate CPU % from Docker stats (Linux specific)
function calculateCpuPercent(stats) {
  const cpuDelta = stats.cpu_stats?.cpu_usage?.total_usage - stats.precpu_stats?.cpu_usage?.total_usage;
  const systemDelta = stats.cpu_stats?.system_cpu_usage - stats.precpu_stats?.system_cpu_usage;
  if (systemDelta > 0 && cpuDelta > 0) {
    const cpuCount = stats.cpu_stats?.online_cpus || 1;
    return (cpuDelta / systemDelta) * cpuCount * 100.0;
  }
  return 0;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 Server listening on http://localhost:${PORT}`));
