# Parallel Task Timer ⏱️

A modern, highly responsive web application built to help you track multiple tasks simultaneously. Whether you're balancing coding, rendering, studying, or taking breaks, Parallel lets you run infinite independent timers at the exact same time.

![Parallel Task Timer Dashboard](Screenshot_2.png)

## ✨ Features

- **Multi-Task Tracking:** Create and run as many independent timers as you need, completely in parallel.
- **Dual Modes:**
  - **Pomodoro Mode:** A traditional countdown timer (default 25 minutes) that notifies you when it's time to take a break.
  - **Stopwatch Mode:** An infinite count-up timer for open-ended tasks.
- **Smart AFK Detection:** Steps away from your keyboard? The app automatically pauses your running timers after a period of inactivity (default 10 minutes) and asks if you want to keep or discard the idle time when you return.
- **Data Persistence:** Built entirely with vanilla JavaScript, HTML, and CSS. All your tasks, times, and settings are saved locally in your browser using `localStorage`. No database or backend required.
- **Beautiful Light UI:** Features a premium, glassmorphic light-mode design with smooth CSS transitions and a clean sidebar layout.
- **Productivity Stats:** A dedicated Stats page provides insights into your total time tracked and active task history.
- **Keyboard Navigation:** Instantly create a new task from anywhere by pressing `Ctrl + K` (or `Cmd + K`).

## 🚀 How to Run

Because this project uses pure front-end web technologies without any build steps or dependencies, getting started is instant:

1. Clone or download this repository.
2. Double-click the `index.html` file to open it in your browser.
3. Start tracking!

## ⚙️ Settings & Configuration

The **Settings** page allows you to tailor the experience to your workflow:
- **AFK Timeout:** Adjust how long the app waits before pausing timers (5, 10, 15, or 30 minutes).
- **Default Pomodoro Duration:** Change the standard countdown time (15, 25, 30, 45, or 60 minutes).
- **Clear Data:** A quick way to wipe all stored data and start fresh.

## 🛠️ Tech Stack

- **HTML5** (Semantic structure)
- **CSS3** (Custom properties, flexbox/grid, transitions, no external frameworks)
- **Vanilla JavaScript** (Event delegation, DOM manipulation, `localStorage` API)
- **FontAwesome** (Icons)
- **Google Fonts** (Inter typeface)

## 📝 License

This project is open-source and available under the MIT License.
