// public/app.js – Frontend logic for Docker Monitor
(() => {
    const apiBase = '';
    const tokenKey = 'docker_monitor_token';

    const loginForm = document.getElementById('login-form');
    const loginScreen = document.getElementById('login-screen');
    const dashboardScreen = document.getElementById('dashboard-screen');
    const loginError = document.getElementById('login-error');
    const logoutBtn = document.getElementById('logout-btn');
    const containersTableBody = document.querySelector('#containers-table tbody');
    const logsSection = document.getElementById('logs-section');
    const logOutput = document.getElementById('log-output');
    const closeLogsBtn = document.getElementById('close-logs');

    let socket = null;

    function showLogin() {
        loginScreen.classList.remove('hidden');
        dashboardScreen.classList.add('hidden');
        loginForm.reset();
        loginError.textContent = '';
    }

    function showDashboard() {
        loginScreen.classList.add('hidden');
        dashboardScreen.classList.remove('hidden');
    }

    function setAuthToken(token) {
        localStorage.setItem(tokenKey, token);
    }

    function getAuthToken() {
        return localStorage.getItem(tokenKey);
    }

    function clearAuth() {
        localStorage.removeItem(tokenKey);
    }

    async function login(username, password) {
        try {
            const res = await fetch(`${apiBase}/api/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Login failed');
            setAuthToken(data.token);
            initSocket();
            showDashboard();
        } catch (e) {
            loginError.textContent = e.message;
        }
    }

    function initSocket() {
        const token = getAuthToken();
        if (!token) return;
        socket = io('', { auth: { token } });

        socket.on('connect', () => console.log('Socket connected'));
        socket.on('disconnect', () => console.log('Socket disconnected'));
        socket.on('containers', renderContainers);
        socket.on('stats', updateStats); // optional future use

        socket.on('connect_error', (err) => {
            console.error('Socket error', err.message);
            if (err.message === 'Authentication error' || err.message === 'Invalid token') {
                clearAuth();
                showLogin();
            }
        });
    }

    function renderContainers(containers) {
        containersTableBody.innerHTML = '';
        document.getElementById('container-count').textContent = containers.length;

        containers.forEach(c => {
            const tr = document.createElement('tr');
            const name = c.Names[0].replace(/^\//, '');
            const isRunning = c.State === 'running';
            const statusClass = isRunning ? 'badge-running' : 'badge-exited';
            const iconClass = isRunning ? 'fa-circle-play' : 'fa-circle-stop';

            tr.innerHTML = `
        <td style="font-weight: 500; color: #fff;">${name}</td>
        <td style="color: #94a3b8;">${c.Image}</td>
        <td>
          <span class="badge ${statusClass}">
            <i class="fa-solid ${iconClass}"></i> ${c.State}
          </span>
        </td>
        <td style="text-align: right;">
          <button class="btn-icon action-btn" data-id="${c.Id}" title="View Logs">
            <i class="fa-solid fa-file-lines"></i>
          </button>
        </td>
      `;
            containersTableBody.appendChild(tr);
        });

        // Attach click listeners
        containersTableBody.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                requestLogs(id);
            });
        });
    }

    function requestLogs(containerId) {
        if (!socket) return;

        // Show loading state
        logOutput.innerHTML = '<div style="padding:1rem; color:#94a3b8;">Loading logs...</div>';
        logsSection.classList.add('active');

        socket.emit('request-logs', containerId, (response) => {
            if (response.success) {
                // Simple formatting for logs
                logOutput.textContent = response.logs;
                // Auto scroll to bottom
                logOutput.scrollTop = logOutput.scrollHeight;
            } else {
                logOutput.innerHTML = `<div style="color:#ef4444;">Error: ${response.error}</div>`;
            }
        });
    }

    function updateStats(stats) {
        // Placeholder – could update UI with CPU/Memory etc.
        console.log('Stats update', stats);
    }

    // Event listeners
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        login(username, password);
    });

    logoutBtn.addEventListener('click', () => {
        clearAuth();
        if (socket) socket.disconnect();
        showLogin();
    });

    closeLogsBtn.addEventListener('click', () => {
        logsSection.classList.remove('active');
        setTimeout(() => { logOutput.textContent = ''; }, 300); // Clear after transition
    });

    // Init on page load
    if (getAuthToken()) {
        initSocket();
        showDashboard();
    } else {
        showLogin();
    }
})();
