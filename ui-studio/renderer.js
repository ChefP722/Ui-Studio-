const canvasStage = document.querySelector(".canvas-stage");
const canvasViewport = document.getElementById("canvasViewport");
const canvasArea = document.getElementById("canvasArea");
const layerSurface = document.getElementById("layerSurface");
const canvasPlaceholder = document.getElementById("canvasPlaceholder");
const presetButtons = document.querySelectorAll(".preset-button");
const toggleAddMenuButton = document.getElementById("toggleAddMenuButton");
const addMenuDropdown = document.getElementById("addMenuDropdown");
const importFontsButton = document.getElementById("importFontsButton");
const addTextButton = document.getElementById("addTextButton");
const addLedButton = document.getElementById("addLedButton");
const addButtonLayerButton = document.getElementById("addButtonLayerButton");
const addBackgroundMenuButton = document.getElementById("addBackgroundMenuButton");
const addIconMenuButton = document.getElementById("addIconMenuButton");
const imageImportInput = document.getElementById("imageImportInput");
const fontImportInput = document.getElementById("fontImportInput");
const saveProjectButton = document.getElementById("saveProjectButton");
const loadProjectButton = document.getElementById("loadProjectButton");
const projectStatus = document.getElementById("projectStatus");
const zoomOutButton = document.getElementById("zoomOutButton");
const zoomFitButton = document.getElementById("zoomFitButton");
const zoomInButton = document.getElementById("zoomInButton");
const zoomLabel = document.getElementById("zoomLabel");
const canvasWidthInput = document.getElementById("canvasWidthInput");
const canvasHeightInput = document.getElementById("canvasHeightInput");
const canvasWidthDownButton = document.getElementById("canvasWidthDownButton");
const canvasWidthUpButton = document.getElementById("canvasWidthUpButton");
const canvasHeightDownButton = document.getElementById("canvasHeightDownButton");
const canvasHeightUpButton = document.getElementById("canvasHeightUpButton");
const layersPanel = document.getElementById("layersPanel");
const mockStatePanel = document.getElementById("mockStatePanel");
const toggleLayerDetailsButton = document.getElementById("toggleLayerDetailsButton");
const layerDetails = document.getElementById("layerDetails");
const layersList = document.getElementById("layersList");
const mockStateControls = document.getElementById("mockStateControls");

const DEFAULT_FONTS = [
  { id: "font-segoe", name: "Segoe UI", family: '"Segoe UI", sans-serif', source: "system" }
];

const editorState = {
  preset: "handheld",
  canvasWidth: 600,
  canvasHeight: 960,
  zoomFactor: 1,
  canvasScale: 1,
  showLayerDetails: false,
  importMode: null,
  layers: [],
  selectedLayerId: null,
  iconAssets: [],
  backgroundAssets: [],
  fonts: [...DEFAULT_FONTS],
  mockState: {
    signalLevel: 0,
    batteryLevel: 0,
    scanActive: false,
    trunkActive: false,
    gpsActive: false,
    warningActive: false,
    emergencyActive: false,
    ledMode: "idle",
    layerVisibility: {}
  }
};

const undoStack = [];
let layerIdCounter = 1;
let dragState = null;
let resizeState = null;
let currentProjectPath = null;

const PRESETS = {
  handheld: { width: 600, height: 960 },
  vehicle: { width: 960, height: 420 },
  tels: { width: 720, height: 720 }
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function cloneState() {
  return JSON.parse(
    JSON.stringify({
      canvasWidth: editorState.canvasWidth,
      canvasHeight: editorState.canvasHeight,
      layers: editorState.layers,
      selectedLayerId: editorState.selectedLayerId,
      iconAssets: editorState.iconAssets,
      backgroundAssets: editorState.backgroundAssets,
      fonts: editorState.fonts,
      mockState: editorState.mockState
    })
  );
}

function pushUndo() {
  undoStack.push(cloneState());
  if (undoStack.length > 100) {
    undoStack.shift();
  }
}

function restoreSnapshot(snapshot) {
  editorState.canvasWidth = snapshot.canvasWidth;
  editorState.canvasHeight = snapshot.canvasHeight;
  editorState.layers = snapshot.layers;
  editorState.selectedLayerId = snapshot.selectedLayerId;
  editorState.iconAssets = snapshot.iconAssets;
  editorState.backgroundAssets = snapshot.backgroundAssets;
  editorState.fonts = snapshot.fonts;
  editorState.mockState = snapshot.mockState;
  layerIdCounter = editorState.layers.reduce((maxId, layer) => Math.max(maxId, Number(layer.id) || 0), 0) + 1;
  syncCanvasInputs();
  renderAll();
}

function undo() {
  if (undoStack.length === 0) {
    return;
  }

  restoreSnapshot(undoStack.pop());
}

function getSelectedLayer() {
  return editorState.layers.find((layer) => layer.id === editorState.selectedLayerId) || null;
}

function setProjectStatus(message) {
  projectStatus.textContent = message;
}

function setMenuOpen(menu, trigger, shouldOpen) {
  menu.classList.toggle("open", shouldOpen);
  menu.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
  if (trigger) {
    trigger.classList.toggle("active", shouldOpen);
  }
}

function closeMenus() {
  setMenuOpen(addMenuDropdown, toggleAddMenuButton, false);
}

function getProjectName(filePath) {
  if (!filePath) {
    return "Unsaved project";
  }

  return filePath.replace(/\\/g, "/").split("/").pop() || filePath;
}

function syncCanvasInputs() {
  canvasWidthInput.value = String(editorState.canvasWidth);
  canvasHeightInput.value = String(editorState.canvasHeight);
}

function updateCanvasScale() {
  const framePadding = 64;
  const availableWidth = Math.max(240, canvasStage.clientWidth - framePadding);
  const availableHeight = Math.max(240, canvasStage.clientHeight - framePadding);
  const fitScale = Math.min(1, availableWidth / editorState.canvasWidth, availableHeight / editorState.canvasHeight);
  editorState.canvasScale = clamp(fitScale * editorState.zoomFactor, 0.15, 4);
  canvasViewport.style.width = `${Math.round(editorState.canvasWidth * editorState.canvasScale)}px`;
  canvasViewport.style.height = `${Math.round(editorState.canvasHeight * editorState.canvasScale)}px`;
  canvasArea.style.width = `${editorState.canvasWidth}px`;
  canvasArea.style.height = `${editorState.canvasHeight}px`;
  canvasArea.style.transform = `scale(${editorState.canvasScale})`;
  zoomLabel.textContent = `${Math.round(editorState.canvasScale * 100)}%`;
}

function setCanvasSize(width, height) {
  editorState.canvasWidth = clamp(Math.round(width), 120, 2000);
  editorState.canvasHeight = clamp(Math.round(height), 120, 2000);
  syncCanvasInputs();
  recenterAnchoredBackground();
  clampLayersToCanvas();
  renderAll();
}

function setPreset(preset) {
  editorState.preset = preset;
  const next = PRESETS[preset] || PRESETS.handheld;
  editorState.canvasWidth = next.width;
  editorState.canvasHeight = next.height;
  presetButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.preset === preset);
  });
  syncCanvasInputs();
  recenterAnchoredBackground();
  clampLayersToCanvas();
  renderAll();
}

function clampLayersToCanvas() {
  editorState.layers.forEach((layer) => {
    if (layer.lockedToCenter && layer.role === "background") {
      return;
    }
    layer.x = clamp(layer.x, 0, Math.max(0, editorState.canvasWidth - layer.width));
    layer.y = clamp(layer.y, 0, Math.max(0, editorState.canvasHeight - layer.height));
  });
}

function recenterAnchoredBackground() {
  const backgroundLayer = editorState.layers.find((layer) => layer.role === "background");
  if (!backgroundLayer) {
    return;
  }
  backgroundLayer.x = Math.max(0, Math.round((editorState.canvasWidth - backgroundLayer.width) / 2));
  backgroundLayer.y = Math.max(0, Math.round((editorState.canvasHeight - backgroundLayer.height) / 2));
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read file: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function loadImageSize(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || 1, height: image.naturalHeight || 1 });
    image.onerror = () => resolve({ width: 100, height: 100 });
    image.src = src;
  });
}

function normalizeName(name) {
  return String(name || "").toLowerCase().replace(/\.[^.]+$/, "");
}

function detectStateMeta(name) {
  const normalized = normalizeName(name);
  const levelMatch = normalized.match(/(?:^|[_\-\s])(0|1|2|3|4|5)(?:$|[_\-\s])/);
  const level = levelMatch ? Number(levelMatch[1]) : null;

  if (/(^|[_\-\s])(sig|signal)/.test(normalized) && level != null) {
    return { kind: "signal", level, groupKey: "signal" };
  }

  if (/(^|[_\-\s])(bat|batt|battery)/.test(normalized) && level != null) {
    return { kind: "battery", level, groupKey: "battery" };
  }

  if (/(scan)/.test(normalized)) {
    return { kind: "scan" };
  }

  if (/(trunk)/.test(normalized)) {
    return { kind: "trunk" };
  }

  if (/(warn|warning|alert)/.test(normalized)) {
    return { kind: "warning" };
  }

  if (/(emerg|emergency|sos)/.test(normalized)) {
    return { kind: "emergency" };
  }

  if (/(gps)/.test(normalized)) {
    return { kind: "gps" };
  }

  return null;
}

function getMockValueForKind(kind) {
  if (kind === "signal") return editorState.mockState.signalLevel;
  if (kind === "battery") return editorState.mockState.batteryLevel;
  if (kind === "scan") return editorState.mockState.scanActive;
  if (kind === "trunk") return editorState.mockState.trunkActive;
  if (kind === "gps") return editorState.mockState.gpsActive;
  if (kind === "warning") return editorState.mockState.warningActive;
  if (kind === "emergency") return editorState.mockState.emergencyActive;
  return null;
}

function getLayerVisible(layer) {
  if (typeof editorState.mockState.layerVisibility[layer.id] === "undefined") {
    editorState.mockState.layerVisibility[layer.id] = true;
  }
  return editorState.mockState.layerVisibility[layer.id] !== false;
}

function fitImageToCanvas(size, fillRatio = 0.85) {
  const maxWidth = editorState.canvasWidth * fillRatio;
  const maxHeight = editorState.canvasHeight * fillRatio;
  const ratio = size.width / size.height || 1;
  let width = maxWidth;
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }
  return {
    width: Math.max(12, Math.round(width)),
    height: Math.max(12, Math.round(height))
  };
}

function centerPosition(width, height) {
  return {
    x: Math.max(0, Math.round((editorState.canvasWidth - width) / 2)),
    y: Math.max(0, Math.round((editorState.canvasHeight - height) / 2))
  };
}

async function addBackgroundLayer(asset) {
  pushUndo();
  editorState.backgroundAssets = [asset, ...editorState.backgroundAssets.filter((item) => item.src !== asset.src)];
  editorState.layers = editorState.layers.filter((layer) => layer.role !== "background");
  const size = await loadImageSize(asset.src);
  const fitted = fitImageToCanvas(size, 0.92);
  const centered = centerPosition(fitted.width, fitted.height);
  editorState.layers.unshift({
    id: layerIdCounter++,
    type: "image",
    role: "background",
    name: asset.name,
    src: asset.src,
    width: fitted.width,
    height: fitted.height,
    x: centered.x,
    y: centered.y,
    rotation: 0,
    lockedToCenter: true,
    visible: true
  });
  editorState.selectedLayerId = editorState.layers[0].id;
  renderAll();
}

async function addIconLayer(asset, options = {}) {
  const size = await loadImageSize(asset.src);
  const fitted = fitImageToCanvas(size, options.fillRatio || 0.16);
  const centered = centerPosition(fitted.width, fitted.height);
  editorState.layers.push({
    id: layerIdCounter++,
    type: "image",
    role: "icon",
    name: asset.name,
    src: asset.src,
    width: fitted.width,
    height: fitted.height,
    x: centered.x,
    y: centered.y,
    rotation: 0,
    mockBinding: asset.mockBinding || null,
    stateKind: asset.stateKind || null,
    visible: true
  });
  editorState.selectedLayerId = editorState.layers[editorState.layers.length - 1].id;
}

function addTextLayer() {
  pushUndo();
  const centered = centerPosition(180, 44);
  editorState.layers.push({
    id: layerIdCounter++,
    type: "text",
    role: "text",
    name: "Text",
    text: "NEW TEXT",
    fontFamily: editorState.fonts[0]?.family || '"Segoe UI", sans-serif',
    fontSize: 28,
    width: 180,
    height: 44,
    x: centered.x,
    y: centered.y,
    rotation: 0,
    visible: true
  });
  editorState.selectedLayerId = editorState.layers[editorState.layers.length - 1].id;
  renderAll();
}

function addLedLayer() {
  pushUndo();
  const centered = centerPosition(10, 10);
  editorState.layers.push({
    id: layerIdCounter++,
    type: "led",
    role: "led",
    name: "LED",
    ledColor: "green",
    width: 10,
    height: 10,
    x: centered.x,
    y: centered.y,
    rotation: 0,
    visible: true
  });
  editorState.selectedLayerId = editorState.layers[editorState.layers.length - 1].id;
  renderAll();
}

function addButtonLayer() {
  pushUndo();
  const centered = centerPosition(64, 24);
  editorState.layers.push({
    id: layerIdCounter++,
    type: "button",
    role: "button",
    name: "Button",
    width: 64,
    height: 24,
    x: centered.x,
    y: centered.y,
    rotation: 0,
    visible: true
  });
  editorState.selectedLayerId = editorState.layers[editorState.layers.length - 1].id;
  renderAll();
}

function getGroupedIconAssets(files) {
  const grouped = [];
  const stateGroups = new Map();

  files.forEach((asset) => {
    const meta = detectStateMeta(asset.name);
    if (meta?.groupKey) {
      const existing = stateGroups.get(meta.groupKey) || [];
      existing.push({ ...asset, meta });
      stateGroups.set(meta.groupKey, existing);
      return;
    }
    grouped.push({ ...asset, stateKind: meta?.kind || null });
  });

  stateGroups.forEach((variants, groupKey) => {
    variants.sort((a, b) => (a.meta.level ?? 0) - (b.meta.level ?? 0));
    const preview = variants.find((variant) => (variant.meta.level ?? 0) === 5) || variants[variants.length - 1];
    grouped.push({
      name: groupKey === "signal" ? "Signal" : "Battery",
      src: preview.src,
      stateKind: groupKey,
      mockBinding: {
        kind: groupKey,
        variants: variants.map((variant) => ({ level: variant.meta.level, src: variant.src, name: variant.name }))
      }
    });
  });

  return grouped;
}

function classifyDroppedImage(file, size) {
  const normalized = normalizeName(file.name);
  if (normalized.includes("radio") || normalized.includes("background") || size.width > 180 || size.height > 180) {
    return "background";
  }
  return "icon";
}

async function handleImportedImages(files, mode) {
  if (!files.length) {
    return;
  }

  pushUndo();
  const prepared = [];
  for (const file of files) {
    const src = await fileToDataUrl(file);
    prepared.push({ name: file.name, src });
  }

  if (mode === "background") {
    for (const asset of prepared) {
      await addBackgroundLayer(asset);
    }
    return;
  }

  const grouped = getGroupedIconAssets(prepared);
  editorState.iconAssets.push(...grouped);
  for (const asset of grouped) {
    await addIconLayer(asset);
  }
  renderAll();
}

async function importFontFile(file) {
  const fontUrl = await fileToDataUrl(file);
  const familyName = file.name.replace(/\.[^.]+$/, "");
  const safeFamily = `UiStudio${familyName.replace(/[^a-z0-9]/gi, "")}${Date.now()}`;
  const fontFace = new FontFace(safeFamily, `url(${fontUrl})`);
  await fontFace.load();
  document.fonts.add(fontFace);
  editorState.fonts.unshift({
    id: `font-${Date.now()}`,
    name: familyName,
    family: `"${safeFamily}", sans-serif`,
    src: fontUrl,
    source: "imported"
  });
}

async function handleDroppedImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    return;
  }
  const src = await fileToDataUrl(file);
  const size = await loadImageSize(src);
  const mode = classifyDroppedImage(file, size);
  if (mode === "background") {
    await addBackgroundLayer({ name: file.name, src });
    return;
  }
  pushUndo();
  const grouped = getGroupedIconAssets([{ name: file.name, src }]);
  editorState.iconAssets.push(...grouped);
  for (const asset of grouped) {
    await addIconLayer(asset);
  }
  renderAll();
}

function renderLayerList() {
  layersList.innerHTML = "";
  const nonBackgroundLayers = editorState.layers.slice().reverse();
  if (!nonBackgroundLayers.length) {
    layersList.innerHTML = '<li class="layers-empty"><strong>No layers yet</strong><span>Use Import or + Add to start building the radio layout.</span></li>';
    layerDetails.textContent = "No layer selected";
    return;
  }

  nonBackgroundLayers.forEach((layer) => {
    const item = document.createElement("li");
    item.className = "layer-row";
    if (layer.id === editorState.selectedLayerId) {
      item.classList.add("selected");
    }
    const typeIcon = document.createElement("div");
    typeIcon.className = "layer-row-icon";
    typeIcon.textContent =
      layer.type === "text" ? "T" :
      layer.type === "led" ? "L" :
      layer.type === "button" ? "B" :
      layer.role === "background" ? "R" :
      "I";
    const copy = document.createElement("div");
    copy.className = "layer-row-copy";
    const title = document.createElement("strong");
    title.textContent = layer.name;
    const subtitle = document.createElement("span");
    subtitle.textContent =
      layer.type === "text" ? "Text layer" :
      layer.type === "led" ? "LED layer" :
      layer.type === "button" ? "Button hotspot" :
      layer.mockBinding?.kind ? `${layer.mockBinding.kind} state group` :
      layer.stateKind ? `${layer.stateKind} toggle` :
      "Image layer";
    copy.append(title, subtitle);
    item.append(typeIcon, copy);
    item.addEventListener("click", () => {
      editorState.selectedLayerId = layer.id;
      renderAll();
    });
    layersList.appendChild(item);
  });

  const selected = getSelectedLayer();
  if (!selected) {
    layerDetails.textContent = "No layer selected";
    return;
  }

  layerDetails.innerHTML = "";
  const title = document.createElement("strong");
  title.textContent = selected.name;
  layerDetails.appendChild(title);

  if (editorState.showLayerDetails) {
    const info = document.createElement("p");
    info.innerHTML = [
      `Type: ${selected.type}`,
      `Position: ${Math.round(selected.x)}, ${Math.round(selected.y)}`,
      `Size: ${Math.round(selected.width)} x ${Math.round(selected.height)}`
    ].join("<br>");
    layerDetails.appendChild(document.createElement("br"));
    layerDetails.appendChild(info);
  }

  const deleteButton = document.createElement("button");
  deleteButton.className = "panel-button layer-delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Remove Layer";
  deleteButton.addEventListener("click", () => {
    pushUndo();
    delete editorState.mockState.layerVisibility[selected.id];
    editorState.layers = editorState.layers.filter((layer) => layer.id !== selected.id);
    editorState.selectedLayerId = null;
    renderAll();
  });
  layerDetails.appendChild(deleteButton);
}

function renderMockStatePanel() {
  mockStateControls.innerHTML = "";
  const imageLayers = editorState.layers.filter((layer) => layer.type === "image" && layer.role !== "background");
  const stateKinds = new Set(imageLayers.map((layer) => layer.mockBinding?.kind || layer.stateKind).filter(Boolean));
  const hasLed = editorState.layers.some((layer) => layer.type === "led");

  const card = document.createElement("div");
  card.className = "mock-state-card";
  card.innerHTML = "<h3>Quick Presets</h3>";

  const presets = document.createElement("div");
  presets.className = "mock-state-preset-grid";
  [
    ["Idle", { signalLevel: 4, batteryLevel: 5, scanActive: false, trunkActive: false, gpsActive: true, warningActive: false, emergencyActive: false, ledMode: "idle" }],
    ["Transmit", { ledMode: "transmitting" }],
    ["Emergency", { emergencyActive: true, warningActive: true, ledMode: "emergency" }],
    ["Low Battery", { batteryLevel: 1 }],
    ["Disconnected", { signalLevel: 0, gpsActive: false, scanActive: false, trunkActive: false, ledMode: "idle" }]
  ].forEach(([label, patch]) => {
    const button = document.createElement("button");
    button.className = "panel-button mock-state-preset";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      Object.assign(editorState.mockState, patch);
      renderAll();
    });
    presets.appendChild(button);
  });
  card.appendChild(presets);

  if (stateKinds.has("signal")) {
    const row = document.createElement("div");
    row.className = "mock-state-row";
    row.innerHTML = `<label class="mock-state-label">Signal <span class="mock-state-value">sig_${editorState.mockState.signalLevel}</span></label>`;
    const input = document.createElement("input");
    input.className = "mock-state-range";
    input.type = "range";
    input.min = "0";
    input.max = "5";
    input.value = String(editorState.mockState.signalLevel);
    input.addEventListener("input", () => {
      editorState.mockState.signalLevel = Number(input.value);
      renderAll();
    });
    row.appendChild(input);
    card.appendChild(row);
  }

  if (stateKinds.has("battery")) {
    const row = document.createElement("div");
    row.className = "mock-state-row";
    row.innerHTML = `<label class="mock-state-label">Battery <span class="mock-state-value">batt_${editorState.mockState.batteryLevel}</span></label>`;
    const input = document.createElement("input");
    input.className = "mock-state-range";
    input.type = "range";
    input.min = "0";
    input.max = "5";
    input.value = String(editorState.mockState.batteryLevel);
    input.addEventListener("input", () => {
      editorState.mockState.batteryLevel = Number(input.value);
      renderAll();
    });
    row.appendChild(input);
    card.appendChild(row);
  }

  [["scan", "Scan", "scanActive"], ["trunk", "Trunk", "trunkActive"], ["gps", "GPS", "gpsActive"], ["warning", "Warning", "warningActive"], ["emergency", "Emergency", "emergencyActive"]]
    .forEach(([kind, label, key], index, array) => {
      if (!stateKinds.has(kind)) return;
      let group = card.querySelector(".mock-state-toggle-group");
      if (!group) {
        group = document.createElement("div");
        group.className = "mock-state-toggle-group";
        card.appendChild(group);
      }
      const row = document.createElement("label");
      row.className = "mock-state-toggle";
      row.innerHTML = `<span class="mock-state-toggle-copy"><strong>${label}</strong><span>Show this indicator</span></span>`;
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = !!editorState.mockState[key];
      checkbox.addEventListener("change", () => {
        editorState.mockState[key] = checkbox.checked;
        renderAll();
      });
      row.appendChild(checkbox);
      group.appendChild(row);
    });

  if (hasLed) {
    const row = document.createElement("div");
    row.className = "mock-state-row";
    row.innerHTML = `<label class="mock-state-label">LED <span class="mock-state-value">${editorState.mockState.ledMode}</span></label>`;
    const select = document.createElement("select");
    select.className = "mock-state-select";
    ["idle", "transmitting", "receiving", "lockout", "emergency"].forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    select.value = editorState.mockState.ledMode;
    select.addEventListener("change", () => {
      editorState.mockState.ledMode = select.value;
      renderAll();
    });
    row.appendChild(select);
    card.appendChild(row);
  }

  mockStateControls.appendChild(card);
}

function getLedColor() {
  if (editorState.mockState.ledMode === "transmitting") return "red";
  if (editorState.mockState.ledMode === "receiving") return "green";
  if (editorState.mockState.ledMode === "lockout") return "orange";
  if (editorState.mockState.ledMode === "emergency") return "red";
  return "green";
}

function renderLayers() {
  layerSurface.innerHTML = "";
  editorState.layers.forEach((layer) => {
    const layerElement = document.createElement("div");
    layerElement.className = "canvas-layer";
    layerElement.dataset.layerId = String(layer.id);
    layerElement.style.left = `${layer.x}px`;
    layerElement.style.top = `${layer.y}px`;
    layerElement.style.width = `${layer.width}px`;
    layerElement.style.height = `${layer.height}px`;
    layerElement.style.transform = `rotate(${layer.rotation}deg)`;
    if (layer.id === editorState.selectedLayerId) {
      layerElement.classList.add("selected");
    }

    if (!getLayerVisible(layer)) {
      layerElement.style.display = "none";
    }

    if (layer.type === "image") {
      let src = layer.src;
      if (layer.mockBinding?.kind && Array.isArray(layer.mockBinding.variants)) {
        const activeLevel = getMockValueForKind(layer.mockBinding.kind);
        const activeVariant = layer.mockBinding.variants.find((variant) => variant.level === activeLevel) || layer.mockBinding.variants[layer.mockBinding.variants.length - 1];
        src = activeVariant?.src || src;
      } else if (layer.stateKind) {
        const active = getMockValueForKind(layer.stateKind);
        if (typeof active === "boolean" && !active) {
          layerElement.style.display = "none";
        }
      }
      const image = document.createElement("img");
      image.src = src;
      image.alt = layer.name;
      layerElement.appendChild(image);
    }

    if (layer.type === "text") {
      layerElement.classList.add("canvas-layer-text");
      layerElement.style.fontFamily = layer.fontFamily;
      layerElement.style.fontSize = `${layer.fontSize}px`;
      layerElement.textContent = layer.text;
    }

    if (layer.type === "led") {
      layerElement.classList.add("canvas-layer-led");
      layerElement.dataset.ledColor = getLedColor();
    }

    if (layer.type === "button") {
      layerElement.classList.add("canvas-layer-button");
      layerElement.textContent = "Button";
    }

    if (!layer.lockedToCenter) {
      const resizeHandle = document.createElement("div");
      resizeHandle.className = "resize-handle";
      resizeHandle.addEventListener("mousedown", (event) => {
        event.stopPropagation();
        resizeState = {
          id: layer.id,
          startX: event.clientX,
          startY: event.clientY,
          width: layer.width,
          height: layer.height
        };
      });
      layerElement.appendChild(resizeHandle);

      layerElement.addEventListener("mousedown", (event) => {
        if (event.target === resizeHandle) return;
        editorState.selectedLayerId = layer.id;
        dragState = {
          id: layer.id,
          startX: event.clientX,
          startY: event.clientY,
          x: layer.x,
          y: layer.y
        };
      });
    }

    layerElement.addEventListener("click", () => {
      editorState.selectedLayerId = layer.id;
      renderAll();
    });

    layerSurface.appendChild(layerElement);
  });
}

function renderAll() {
  updateCanvasScale();
  renderLayers();
  renderLayerList();
  renderMockStatePanel();
  canvasPlaceholder.classList.toggle("hidden", editorState.layers.length > 0);
  layerDetails.classList.toggle("hidden", !editorState.showLayerDetails && !getSelectedLayer());
}

function buildProjectPayload() {
  return {
    version: 1,
    preset: editorState.preset,
    canvasWidth: editorState.canvasWidth,
    canvasHeight: editorState.canvasHeight,
    layers: editorState.layers,
    selectedLayerId: editorState.selectedLayerId,
    iconAssets: editorState.iconAssets,
    backgroundAssets: editorState.backgroundAssets,
    fonts: editorState.fonts,
    mockState: editorState.mockState
  };
}

async function saveProject() {
  const result = await window.uiStudioProject?.saveProject?.(buildProjectPayload());
  if (!result || result.canceled) return;
  currentProjectPath = result.filePath || null;
  setProjectStatus(`Saved: ${getProjectName(currentProjectPath)}`);
}

async function hydrateFonts(fonts) {
  for (const font of fonts || []) {
    if (font.source !== "imported" || !font.src) continue;
    const familyMatch = String(font.family || "").match(/"([^"]+)"/);
    const familyName = familyMatch ? familyMatch[1] : font.name;
    if (!familyName) continue;
    try {
      const face = new FontFace(familyName, `url(${font.src})`);
      await face.load();
      document.fonts.add(face);
    } catch {}
  }
}

async function loadProject() {
  const result = await window.uiStudioProject?.loadProject?.();
  if (!result || result.canceled) return;
  const project = result.project || {};
  await hydrateFonts(project.fonts);
  editorState.preset = project.preset || "handheld";
  editorState.canvasWidth = project.canvasWidth || PRESETS[editorState.preset].width;
  editorState.canvasHeight = project.canvasHeight || PRESETS[editorState.preset].height;
  editorState.layers = Array.isArray(project.layers) ? project.layers : [];
  editorState.selectedLayerId = project.selectedLayerId || null;
  editorState.iconAssets = Array.isArray(project.iconAssets) ? project.iconAssets : [];
  editorState.backgroundAssets = Array.isArray(project.backgroundAssets) ? project.backgroundAssets : [];
  editorState.fonts = Array.isArray(project.fonts) && project.fonts.length ? project.fonts : [...DEFAULT_FONTS];
  editorState.mockState = {
    signalLevel: 0,
    batteryLevel: 0,
    scanActive: false,
    trunkActive: false,
    gpsActive: false,
    warningActive: false,
    emergencyActive: false,
    ledMode: "idle",
    layerVisibility: {},
    ...(project.mockState || {})
  };
  layerIdCounter = editorState.layers.reduce((maxId, layer) => Math.max(maxId, Number(layer.id) || 0), 0) + 1;
  syncCanvasInputs();
  presetButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.preset === editorState.preset);
  });
  currentProjectPath = result.filePath || null;
  setProjectStatus(`Loaded: ${getProjectName(currentProjectPath)}`);
  renderAll();
}

toggleAddMenuButton.addEventListener("click", () => {
  const shouldOpen = !addMenuDropdown.classList.contains("open");
  setMenuOpen(addMenuDropdown, toggleAddMenuButton, shouldOpen);
});

importFontsButton.addEventListener("click", () => {
  closeMenus();
  fontImportInput.click();
});
addTextButton.addEventListener("click", () => {
  closeMenus();
  addTextLayer();
});
addLedButton.addEventListener("click", () => {
  closeMenus();
  addLedLayer();
});
addButtonLayerButton.addEventListener("click", () => {
  closeMenus();
  addButtonLayer();
});
addBackgroundMenuButton.addEventListener("click", () => {
  editorState.importMode = "background";
  closeMenus();
  imageImportInput.click();
});
addIconMenuButton.addEventListener("click", () => {
  editorState.importMode = "icons";
  closeMenus();
  imageImportInput.click();
});
saveProjectButton.addEventListener("click", () => void saveProject());
loadProjectButton.addEventListener("click", () => void loadProject());
toggleLayerDetailsButton.addEventListener("click", () => {
  editorState.showLayerDetails = !editorState.showLayerDetails;
  layerDetails.classList.toggle("hidden", !editorState.showLayerDetails && !getSelectedLayer());
  renderLayerList();
});

imageImportInput.addEventListener("change", (event) => {
  void (async () => {
    const files = Array.from(event.target.files || []);
    const mode = editorState.importMode === "background" ? "background" : "icons";
    await handleImportedImages(files, mode);
    closeMenus();
    imageImportInput.value = "";
  })();
});

fontImportInput.addEventListener("change", (event) => {
  void (async () => {
    const files = Array.from(event.target.files || []);
    for (const file of files) {
      await importFontFile(file);
    }
    fontImportInput.value = "";
  })();
});

canvasArea.addEventListener("dragover", (event) => {
  event.preventDefault();
  canvasArea.classList.add("drag-over");
});
canvasArea.addEventListener("dragleave", (event) => {
  event.preventDefault();
  canvasArea.classList.remove("drag-over");
});
canvasArea.addEventListener("drop", (event) => {
  event.preventDefault();
  canvasArea.classList.remove("drag-over");
  const file = event.dataTransfer?.files?.[0];
  void handleDroppedImage(file);
});

window.addEventListener("mousemove", (event) => {
  const scale = editorState.canvasScale || 1;
  if (dragState) {
    const layer = editorState.layers.find((item) => item.id === dragState.id);
    if (!layer) return;
    layer.x = clamp(dragState.x + (event.clientX - dragState.startX) / scale, 0, Math.max(0, editorState.canvasWidth - layer.width));
    layer.y = clamp(dragState.y + (event.clientY - dragState.startY) / scale, 0, Math.max(0, editorState.canvasHeight - layer.height));
    renderAll();
  }
  if (resizeState) {
    const layer = editorState.layers.find((item) => item.id === resizeState.id);
    if (!layer) return;
    layer.width = clamp(resizeState.width + (event.clientX - resizeState.startX) / scale, 8, editorState.canvasWidth - layer.x);
    layer.height = clamp(resizeState.height + (event.clientY - resizeState.startY) / scale, 8, editorState.canvasHeight - layer.y);
    renderAll();
  }
});

window.addEventListener("mouseup", () => {
  dragState = null;
  resizeState = null;
});

window.addEventListener("keydown", (event) => {
  if (event.ctrlKey && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undo();
    return;
  }
  if (event.ctrlKey && event.key.toLowerCase() === "s") {
    event.preventDefault();
    void saveProject();
    return;
  }
  if ((event.key === "Delete" || event.key === "Backspace") && editorState.selectedLayerId != null) {
    event.preventDefault();
    const selected = editorState.selectedLayerId;
    pushUndo();
    delete editorState.mockState.layerVisibility[selected];
    editorState.layers = editorState.layers.filter((layer) => layer.id !== selected);
    editorState.selectedLayerId = null;
    renderAll();
  }
});

window.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  if (!target.closest("#toggleAddMenuButton") && !target.closest("#addMenuDropdown")) {
    setMenuOpen(addMenuDropdown, toggleAddMenuButton, false);
  }
});

canvasWidthInput.addEventListener("change", () => setCanvasSize(Number(canvasWidthInput.value), editorState.canvasHeight));
canvasHeightInput.addEventListener("change", () => setCanvasSize(editorState.canvasWidth, Number(canvasHeightInput.value)));
canvasWidthDownButton.addEventListener("click", () => setCanvasSize(editorState.canvasWidth - 10, editorState.canvasHeight));
canvasWidthUpButton.addEventListener("click", () => setCanvasSize(editorState.canvasWidth + 10, editorState.canvasHeight));
canvasHeightDownButton.addEventListener("click", () => setCanvasSize(editorState.canvasWidth, editorState.canvasHeight - 10));
canvasHeightUpButton.addEventListener("click", () => setCanvasSize(editorState.canvasWidth, editorState.canvasHeight + 10));
zoomOutButton.addEventListener("click", () => {
  editorState.zoomFactor = clamp(editorState.zoomFactor - 0.2, 0.2, 4);
  updateCanvasScale();
});
zoomInButton.addEventListener("click", () => {
  editorState.zoomFactor = clamp(editorState.zoomFactor + 0.2, 0.2, 4);
  updateCanvasScale();
});
zoomFitButton.addEventListener("click", () => {
  editorState.zoomFactor = 1;
  updateCanvasScale();
});
window.addEventListener("resize", () => updateCanvasScale());
presetButtons.forEach((button) => {
  button.addEventListener("click", () => setPreset(button.dataset.preset));
});

syncCanvasInputs();
setPreset("handheld");
