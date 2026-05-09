const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs/promises");

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 760,
    backgroundColor: "#121212",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.js")
    }
  });

  mainWindow.loadFile(path.join(__dirname, "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("project:save", async (_event, payload) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: "Save Ui Studio Project",
    defaultPath: "ui-studio-project.uistudio.json",
    filters: [
      { name: "Ui Studio Project", extensions: ["uistudio.json"] },
      { name: "JSON", extensions: ["json"] }
    ]
  });

  if (canceled || !filePath) {
    return { canceled: true };
  }

  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
  return { canceled: false, filePath };
});

ipcMain.handle("project:load", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Open Ui Studio Project",
    properties: ["openFile"],
    filters: [
      { name: "Ui Studio Project", extensions: ["uistudio.json", "json"] }
    ]
  });

  if (canceled || !filePaths.length) {
    return { canceled: true };
  }

  const filePath = filePaths[0];
  const raw = await fs.readFile(filePath, "utf8");
  return {
    canceled: false,
    filePath,
    project: JSON.parse(raw)
  };
});
