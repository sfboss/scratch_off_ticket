# Cherry Cash • Tic-Tac-Toe

Scratch the silver stars to reveal three matching faces in a row, column, or diagonal. Each ticket has one winning line and six red Xs. **New ticket** picks a different line from the previous ticket. This is a just-for-fun demo with no payments or real prizes.

## Play locally

Run this command from the repository root and open [localhost:8000](http://localhost:8000).

```sh
python3 -m http.server 8000 --directory public
```

Drag the coin or scratch directly with a finger or mouse. For keyboard play, focus the ticket and press Enter or Space to reveal one spot at a time. **Reveal all** uncovers the entire ticket. The speaker button toggles scratch sounds.

## Deploy to Vercel

Import the repository with the repository root as the project root. Vercel serves `public/` using the included `vercel.json`. No install step, build command, backend, or environment variables are required.

## Customize

- `public/index.html` contains the ticket layout, controls, and styling.
- `public/scratch.js` handles the eight lines, canvas scratching, audio, and win effects.
- Replace `public/face.png` with a portrait PNG to change the matching symbol.
- `public/ticket.webp`, `public/table.webp`, and `public/coin.webp` provide the artwork. Keep the ticket grid aligned with the tile coordinates in `makeTile`.
