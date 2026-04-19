# Ui Studio

A beginner-friendly Electron desktop app starter for TimmyG Studios' Tommy Radio.

## What this app does

- Opens a desktop window with Electron
- Loads `index.html`
- Shows a centered canvas area
- Displays an `Assets` sidebar on the left
- Displays a `Layers` sidebar on the right
- Lets you drag one PNG image onto the canvas

## Simple file structure

```text
ui-studio/
  .gitignore
  index.html
  main.js
  package.json
  README.md
  renderer.js
  styles.css
```

## Where each file goes

### `package.json`
Put this in the root of the project. It tells Node.js what the app is called, which file starts Electron, and which command to run.

### `main.js`
Put this in the root of the project. This is the Electron main process file that opens the desktop window and loads `index.html`.

### `index.html`
Put this in the root of the project. This is the user interface layout with the left sidebar, center canvas, and right sidebar.

### `styles.css`
Put this in the root of the project. This controls the look of the sidebars, canvas, and layout.

### `renderer.js`
Put this in the root of the project. This handles the drag-and-drop behavior for the PNG image.

### `.gitignore`
Put this in the root of the project. This tells Git not to upload folders like `node_modules`.

## Step-by-step run instructions

1. Install [Node.js](https://nodejs.org/) if you do not already have it.
2. Open a terminal in this folder:

   ```powershell
   cd C:\Users\Joshua\Documents\Codex\2026-04-19-ok-buddy-we-got-a-new\ui-studio
   ```

3. Install the app dependencies:

   ```powershell
   npm install
   ```

4. Start the Electron app:

   ```powershell
   npm start
   ```

5. When the app opens, drag one `.png` file onto the center canvas.

## Step-by-step GitHub setup

1. Create a new empty repository on GitHub named `ui-studio`.
2. In this project folder, run:

   ```powershell
   git init
   git add .
   git commit -m "Initial Ui Studio Electron starter"
   ```

3. Connect your GitHub repo:

   ```powershell
   git remote add origin YOUR_GITHUB_REPO_URL
   git branch -M main
   git push -u origin main
   ```

Replace `YOUR_GITHUB_REPO_URL` with the URL GitHub gives you.

## Next idea

Once this base is working, we can add:

- multiple draggable assets
- resize handles
- layer reordering
- save and load projects
- export for Tommy Radio layouts
