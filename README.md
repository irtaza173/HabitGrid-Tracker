# HabitGrid: Habit Tracker

Track daily habits, keep your streaks alive and see the whole year as a GitHub-style contribution heatmap. It works offline and needs no account; your data stays on your device.

**Live demo:** https://irtaza-habitgrid.vercel.app

## Features

- Add habits with a name and colour. Rename one inline by clicking its title.
- Tick off the last 7 days with one click, or click any square in the 53-week heatmap to fix your history.
- See the current streak, best streak and 30-day completion rate for each habit.
- A dashboard shows habits done today, the longest active streak and your average completion.
- Export your data to JSON and import it on another device.
- All dates use your local timezone, so "today" stays correct after midnight.
- On first visit it loads sample history so you can see the heatmap right away.

## Tech

- TypeScript in strict mode with no runtime dependencies
- Vite
- localStorage persistence that falls back to memory in private mode
- Accessible controls: real buttons, `aria-pressed` and labelled cells
- Responsive CSS Grid layout
- Deployed on Vercel

## Run locally

```bash
npm install
npm run dev
npm run build
```

## License

MIT © Irtaza Nadeem
