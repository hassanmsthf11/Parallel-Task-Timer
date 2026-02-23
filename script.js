// ==========================================
// PARALLEL TASK TIMER — Full Application Logic
// Uses EVENT DELEGATION for robust button handling
// ==========================================

(function () {
    'use strict';

    // --- State ---
    var tasks = [];
    var settings = { afkTimeout: 10, pomodoroDuration: 25 };
    var activeIntervals = {};
    var lastActivityTime = Date.now();
    var afkCheckInterval = null;

    // Load from localStorage
    try {
        var storedTasks = localStorage.getItem('parallel_tasks');
        if (storedTasks) tasks = JSON.parse(storedTasks);
    } catch (e) {
        tasks = [];
    }
    try {
        var storedSettings = localStorage.getItem('parallel_settings');
        if (storedSettings) settings = JSON.parse(storedSettings);
    } catch (e) {
        settings = { afkTimeout: 10, pomodoroDuration: 25 };
    }

    // --- DOM References ---
    var timersGrid = document.getElementById('timers-grid');
    var addTaskBtn = document.getElementById('add-task-btn');
    var addTaskModal = document.getElementById('add-task-modal');
    var cancelAddBtn = document.getElementById('cancel-add-btn');
    var confirmAddBtn = document.getElementById('confirm-add-btn');
    var taskNameInput = document.getElementById('task-name');
    var afkModal = document.getElementById('afk-modal');
    var keepTimeBtn = document.getElementById('keep-time-btn');
    var discardTimeBtn = document.getElementById('discard-time-btn');
    var afkTimeoutSelect = document.getElementById('afk-timeout-select');
    var pomodoroDurationSelect = document.getElementById('pomodoro-duration-select');
    var clearAllBtn = document.getElementById('clear-all-btn');

    // =====================
    // PERSISTENCE
    // =====================
    function saveTasks() {
        localStorage.setItem('parallel_tasks', JSON.stringify(tasks));
    }

    function saveSettings() {
        localStorage.setItem('parallel_settings', JSON.stringify(settings));
    }

    function loadSettings() {
        if (afkTimeoutSelect) afkTimeoutSelect.value = String(settings.afkTimeout);
        if (pomodoroDurationSelect) pomodoroDurationSelect.value = String(settings.pomodoroDuration);
    }

    // =====================
    // UTILITIES
    // =====================
    function formatTime(ms) {
        if (ms < 0) ms = 0;
        var totalSeconds = Math.floor(ms / 1000);
        var hours = Math.floor(totalSeconds / 3600);
        var minutes = Math.floor((totalSeconds % 3600) / 60);
        var seconds = totalSeconds % 60;

        var hh = (hours < 10 ? '0' : '') + hours;
        var mm = (minutes < 10 ? '0' : '') + minutes;
        var ss = (seconds < 10 ? '0' : '') + seconds;

        if (hours > 0) {
            return hh + ':' + mm + ':' + ss;
        }
        return mm + ':' + ss;
    }

    function escapeHtml(str) {
        var div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    function generateId() {
        return 'task_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6);
    }

    function showNotification(title, body) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body: body });
        }
    }

    function getPomodoroDurationMs() {
        return settings.pomodoroDuration * 60 * 1000;
    }

    // =====================
    // TIMER MATH
    // =====================
    function getTaskCurrentTimeMs(task) {
        var baseTime = task.totalMs || 0;
        if (task.status === 'running' && task.lastStartTime) {
            var elapsed = Date.now() - task.lastStartTime;
            if (task.mode === 'pomodoro') {
                return Math.max(0, baseTime - elapsed);
            }
            return baseTime + elapsed;
        }
        return baseTime;
    }

    // =====================
    // RENDERING — TIMERS
    // =====================
    function renderTimers() {
        if (!timersGrid) return;
        timersGrid.innerHTML = '';

        if (tasks.length === 0) {
            timersGrid.innerHTML =
                '<div class="empty-state">' +
                '<i class="fa-solid fa-clock"></i>' +
                '<h3>No tasks yet</h3>' +
                '<p>Click "+ New Task" to start tracking your time.</p>' +
                '</div>';
            return;
        }

        // Sort: running first
        var sorted = tasks.slice().sort(function (a, b) {
            if (a.status === 'running' && b.status !== 'running') return -1;
            if (a.status !== 'running' && b.status === 'running') return 1;
            return 0;
        });

        for (var i = 0; i < sorted.length; i++) {
            var task = sorted[i];
            var currentMs = getTaskCurrentTimeMs(task);
            var time = formatTime(currentMs);
            var isRunning = (task.status === 'running');

            var playPauseBtn = '';
            if (isRunning) {
                playPauseBtn = '<button class="control-btn pause-btn" data-action="pause" data-task-id="' + task.id + '" title="Pause"><i class="fa-solid fa-pause"></i></button>';
            } else {
                playPauseBtn = '<button class="control-btn play-btn" data-action="play" data-task-id="' + task.id + '" title="Start"><i class="fa-solid fa-play"></i></button>';
            }

            var html =
                '<div class="timer-card' + (isRunning ? ' running' : '') + '">' +
                '<div class="timer-header">' +
                '<div>' +
                '<div class="task-title">' + escapeHtml(task.name) + '</div>' +
                '<span class="task-mode-badge">' + task.mode.toUpperCase() + '</span>' +
                '</div>' +
                '<button class="icon-btn" data-action="delete" data-task-id="' + task.id + '" title="Delete">' +
                '<i class="fa-solid fa-trash"></i>' +
                '</button>' +
                '</div>' +
                '<div class="time-display" id="display-' + task.id + '">' + time + '</div>' +
                '<div class="timer-controls">' +
                playPauseBtn +
                '<button class="control-btn stop-btn" data-action="reset" data-task-id="' + task.id + '" title="Reset"><i class="fa-solid fa-rotate-right"></i></button>' +
                '</div>' +
                '</div>';

            timersGrid.insertAdjacentHTML('beforeend', html);
        }
    }

    // =====================
    // RENDERING — STATS
    // =====================
    function renderStats() {
        var container = document.getElementById('stats-container');
        if (!container) return;

        var totalTasks = tasks.length;
        var runningCount = 0;
        var totalMs = 0;

        for (var i = 0; i < tasks.length; i++) {
            if (tasks[i].status === 'running') runningCount++;
            totalMs += getTaskCurrentTimeMs(tasks[i]);
        }

        var html =
            '<div class="stat-card">' +
            '<div class="stat-icon blue"><i class="fa-solid fa-list-check"></i></div>' +
            '<div class="stat-label">Total Tasks</div>' +
            '<div class="stat-value">' + totalTasks + '</div>' +
            '</div>' +
            '<div class="stat-card">' +
            '<div class="stat-icon green"><i class="fa-solid fa-play"></i></div>' +
            '<div class="stat-label">Running Now</div>' +
            '<div class="stat-value">' + runningCount + '</div>' +
            '</div>' +
            '<div class="stat-card">' +
            '<div class="stat-icon orange"><i class="fa-solid fa-clock"></i></div>' +
            '<div class="stat-label">Total Time</div>' +
            '<div class="stat-value">' + formatTime(totalMs) + '</div>' +
            '</div>';

        // Task list
        if (tasks.length > 0) {
            html += '<div class="stats-history"><h3>All Tasks</h3><div class="history-list">';
            for (var j = 0; j < tasks.length; j++) {
                var ms = getTaskCurrentTimeMs(tasks[j]);
                html +=
                    '<div class="history-item">' +
                    '<span class="task-name">' + escapeHtml(tasks[j].name) + '</span>' +
                    '<span class="task-time">' + formatTime(ms) + '</span>' +
                    '</div>';
            }
            html += '</div></div>';
        }

        container.innerHTML = html;
    }

    // =====================
    // TIMER ACTIONS
    // =====================
    function startTimer(id) {
        var task = findTask(id);
        if (!task) return;

        if (task.mode === 'pomodoro' && task.totalMs <= 0) {
            task.totalMs = getPomodoroDurationMs();
        }

        task.status = 'running';
        task.lastStartTime = Date.now();
        saveTasks();
        startInterval(id);
        renderTimers();
        renderStats();
    }

    function startInterval(id) {
        if (activeIntervals[id]) clearInterval(activeIntervals[id]);

        activeIntervals[id] = setInterval(function () {
            var task = findTask(id);
            if (!task) {
                clearInterval(activeIntervals[id]);
                delete activeIntervals[id];
                return;
            }

            var currentMs = getTaskCurrentTimeMs(task);
            var el = document.getElementById('display-' + id);
            if (el) el.textContent = formatTime(currentMs);

            // Auto-stop pomodoro at 0
            if (task.mode === 'pomodoro' && currentMs <= 0 && task.status === 'running') {
                pauseTimer(id, false);
                showNotification('Pomodoro Finished!', task.name + ' session is complete. Take a break!');
            }
        }, 500);
    }

    function pauseTimer(id, isAfk) {
        var task = findTask(id);
        if (!task) return;

        if (task.status === 'running' && task.lastStartTime) {
            var elapsed = Date.now() - task.lastStartTime;
            if (task.mode === 'pomodoro') {
                task.totalMs = Math.max(0, task.totalMs - elapsed);
            } else {
                task.totalMs = task.totalMs + elapsed;
            }
        }

        task.status = isAfk ? 'afk_paused' : 'paused';
        task.lastStartTime = null;
        saveTasks();

        if (activeIntervals[id]) {
            clearInterval(activeIntervals[id]);
            delete activeIntervals[id];
        }

        renderTimers();
        renderStats();
    }

    function resetTimer(id) {
        var task = findTask(id);
        if (!task) return;

        if (activeIntervals[id]) {
            clearInterval(activeIntervals[id]);
            delete activeIntervals[id];
        }

        task.status = 'paused';
        task.totalMs = (task.mode === 'pomodoro') ? getPomodoroDurationMs() : 0;
        task.lastStartTime = null;
        saveTasks();
        renderTimers();
        renderStats();
    }

    function deleteTask(id) {
        if (!confirm('Delete this task?')) return;

        if (activeIntervals[id]) {
            clearInterval(activeIntervals[id]);
            delete activeIntervals[id];
        }

        var newTasks = [];
        for (var i = 0; i < tasks.length; i++) {
            if (tasks[i].id !== id) newTasks.push(tasks[i]);
        }
        tasks = newTasks;
        saveTasks();
        renderTimers();
        renderStats();
    }

    function findTask(id) {
        for (var i = 0; i < tasks.length; i++) {
            if (tasks[i].id === id) return tasks[i];
        }
        return null;
    }

    // =====================
    // EVENT DELEGATION — The key fix!
    // Instead of attaching listeners to each button (which breaks when
    // buttons are re-rendered), we listen once on the parent container.
    // =====================
    function setupTimerGridDelegation() {
        if (!timersGrid) return;

        timersGrid.addEventListener('click', function (e) {
            // Find the closest button with a data-action
            var btn = e.target.closest('[data-action]');
            if (!btn) return;

            var action = btn.getAttribute('data-action');
            var taskId = btn.getAttribute('data-task-id');
            if (!taskId) return;

            switch (action) {
                case 'play':
                    startTimer(taskId);
                    break;
                case 'pause':
                    pauseTimer(taskId, false);
                    break;
                case 'reset':
                    resetTimer(taskId);
                    break;
                case 'delete':
                    deleteTask(taskId);
                    break;
            }
        });
    }

    // =====================
    // TASK CREATION
    // =====================
    function createTask() {
        var name = taskNameInput.value.trim();
        if (!name) {
            taskNameInput.focus();
            taskNameInput.style.borderColor = '#ef4444';
            setTimeout(function () { taskNameInput.style.borderColor = ''; }, 1500);
            return;
        }

        var modeRadio = document.querySelector('input[name="timer-mode"]:checked');
        var mode = modeRadio ? modeRadio.value : 'stopwatch';

        var newTask = {
            id: generateId(),
            name: name,
            mode: mode,
            totalMs: (mode === 'pomodoro') ? getPomodoroDurationMs() : 0,
            status: 'paused',
            lastStartTime: null,
            createdAt: Date.now()
        };

        tasks.push(newTask);
        saveTasks();
        renderTimers();
        renderStats();
        addTaskModal.classList.add('hidden');
    }

    // =====================
    // MODAL MANAGEMENT
    // =====================
    function openModal() {
        taskNameInput.value = '';
        var stopwatchRadio = document.querySelector('input[name="timer-mode"][value="stopwatch"]');
        if (stopwatchRadio) stopwatchRadio.checked = true;
        addTaskModal.classList.remove('hidden');
        setTimeout(function () { taskNameInput.focus(); }, 150);
    }

    function closeModal() {
        addTaskModal.classList.add('hidden');
    }

    // =====================
    // ALL EVENT LISTENERS
    // =====================
    function setupEventListeners() {
        // --- New Task button ---
        if (addTaskBtn) {
            addTaskBtn.addEventListener('click', openModal);
        }

        // --- Cancel button ---
        if (cancelAddBtn) {
            cancelAddBtn.addEventListener('click', closeModal);
        }

        // --- Create button ---
        if (confirmAddBtn) {
            confirmAddBtn.addEventListener('click', createTask);
        }

        // --- Enter key in input ---
        if (taskNameInput) {
            taskNameInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    createTask();
                }
            });
        }

        // --- Modal overlay click to close ---
        var overlays = document.querySelectorAll('.modal-overlay');
        for (var i = 0; i < overlays.length; i++) {
            overlays[i].addEventListener('click', function () {
                addTaskModal.classList.add('hidden');
                afkModal.classList.add('hidden');
            });
        }

        // --- AFK Modal: Keep Time ---
        if (keepTimeBtn) {
            keepTimeBtn.addEventListener('click', function () {
                afkModal.classList.add('hidden');
                lastActivityTime = Date.now();
                for (var i = 0; i < tasks.length; i++) {
                    if (tasks[i].status === 'afk_paused') {
                        startTimer(tasks[i].id);
                    }
                }
            });
        }

        // --- AFK Modal: Discard Time ---
        if (discardTimeBtn) {
            discardTimeBtn.addEventListener('click', function () {
                afkModal.classList.add('hidden');
                lastActivityTime = Date.now();
                var afkMs = settings.afkTimeout * 60 * 1000;

                for (var i = 0; i < tasks.length; i++) {
                    if (tasks[i].status === 'afk_paused') {
                        if (tasks[i].mode === 'stopwatch') {
                            tasks[i].totalMs = Math.max(0, tasks[i].totalMs - afkMs);
                        } else {
                            tasks[i].totalMs = Math.min(getPomodoroDurationMs(), tasks[i].totalMs + afkMs);
                        }
                        tasks[i].status = 'paused';
                    }
                }
                saveTasks();
                renderTimers();
                renderStats();
            });
        }

        // --- Sidebar Navigation ---
        var navLinks = document.querySelectorAll('.nav-link');
        for (var n = 0; n < navLinks.length; n++) {
            navLinks[n].addEventListener('click', function (e) {
                e.preventDefault();
                var page = this.getAttribute('data-page');

                // Update active state
                for (var j = 0; j < navLinks.length; j++) {
                    navLinks[j].classList.remove('active');
                }
                this.classList.add('active');

                // Show correct page
                var pages = document.querySelectorAll('.page');
                for (var k = 0; k < pages.length; k++) {
                    pages[k].classList.remove('active-page');
                }
                var target = document.getElementById('page-' + page);
                if (target) target.classList.add('active-page');

                if (page === 'stats') renderStats();
            });
        }

        // --- Settings: AFK Timeout ---
        if (afkTimeoutSelect) {
            afkTimeoutSelect.addEventListener('change', function () {
                settings.afkTimeout = parseInt(this.value, 10);
                saveSettings();
                restartAfkDetection();
            });
        }

        // --- Settings: Pomodoro Duration ---
        if (pomodoroDurationSelect) {
            pomodoroDurationSelect.addEventListener('change', function () {
                settings.pomodoroDuration = parseInt(this.value, 10);
                saveSettings();
            });
        }

        // --- Settings: Clear All ---
        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', function () {
                if (!confirm('Delete ALL tasks and reset settings?')) return;
                // Stop all intervals
                for (var key in activeIntervals) {
                    clearInterval(activeIntervals[key]);
                }
                activeIntervals = {};
                tasks = [];
                settings = { afkTimeout: 10, pomodoroDuration: 25 };
                saveTasks();
                saveSettings();
                loadSettings();
                renderTimers();
                renderStats();
            });
        }

        // --- Keyboard Shortcuts ---
        document.addEventListener('keydown', function (e) {
            // Ctrl/Cmd + K => New Task
            if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                if (addTaskModal.classList.contains('hidden')) {
                    openModal();
                } else {
                    closeModal();
                }
            }
            // Escape => close modals
            if (e.key === 'Escape') {
                closeModal();
            }
        });

        // --- Event delegation for timer buttons ---
        setupTimerGridDelegation();
    }

    // =====================
    // AFK DETECTION
    // =====================
    function startAfkDetection() {
        var events = ['mousemove', 'keydown', 'scroll', 'click', 'touchstart'];
        for (var i = 0; i < events.length; i++) {
            document.addEventListener(events[i], function () {
                lastActivityTime = Date.now();
            });
        }

        var timeoutMs = settings.afkTimeout * 60 * 1000;

        afkCheckInterval = setInterval(function () {
            var isAfk = (Date.now() - lastActivityTime) > timeoutMs;
            var hasRunning = false;
            for (var i = 0; i < tasks.length; i++) {
                if (tasks[i].status === 'running') { hasRunning = true; break; }
            }

            if (isAfk && hasRunning) {
                showNotification('Are you still there?', 'Timers paused due to inactivity.');
                for (var j = 0; j < tasks.length; j++) {
                    if (tasks[j].status === 'running') {
                        pauseTimer(tasks[j].id, true);
                    }
                }
                afkModal.classList.remove('hidden');
            }
        }, 30000);
    }

    function restartAfkDetection() {
        if (afkCheckInterval) clearInterval(afkCheckInterval);
        startAfkDetection();
    }

    // =====================
    // INITIALIZATION
    // =====================
    function init() {
        loadSettings();
        renderTimers();
        renderStats();
        setupEventListeners();
        startAfkDetection();

        // Resume any running timers
        for (var i = 0; i < tasks.length; i++) {
            if (tasks[i].status === 'running') {
                startInterval(tasks[i].id);
            }
        }

        // Request notification permission
        if ('Notification' in window && Notification.permission !== 'denied') {
            Notification.requestPermission();
        }
    }

    // --- GO! ---
    init();

})();
