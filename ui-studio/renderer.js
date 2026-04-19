const canvasArea = document.getElementById("canvasArea");
const layerSurface = document.getElementById("layerSurface");
const canvasPlaceholder = document.getElementById("canvasPlaceholder");
const layersList = document.getElementById("layersList");
const layerDetails = document.getElementById("layerDetails");
const presetButtons = document.querySelectorAll(".preset-button");

const editorState = {
  preset: "handheld",
  layers: [],
  selectedLayerId: null
};

let layerIdCounter = 1;
let dragState = null;
let resizeState = null;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getCanvasSize() {
  return {
    width: canvasArea.clientWidth,
    height: canvasArea.clientHeight
  };
}

function getSelectedLayer() {
  return editorState.layers.find((layer) => layer.id === editorState.selectedLayerId) || null;
}

function selectLayer(layerId) {
  editorState.selectedLayerId = layerId;
  renderLayers();
}

function updatePlaceholder() {
  canvasPlaceholder.classList.toggle("hidden", editorState.layers.length > 0);
}

function setPreset(preset) {
  editorState.preset = preset;
  canvasArea.dataset.preset = preset;

  presetButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.preset === preset);
  });

  const canvasSize = getCanvasSize();
  editorState.layers.forEach((layer) => {
    layer.x = clamp(layer.x, 0, Math.max(0, canvasSize.width - layer.width));
    layer.y = clamp(layer.y, 0, Math.max(0, canvasSize.height - layer.height));
    layer.width = Math.min(layer.width, canvasSize.width);
    layer.height = Math.min(layer.height, canvasSize.height);
  });

  renderLayers();
}

function renderLayerList() {
  if (editorState.layers.length === 0) {
    layersList.innerHTML = "<li>No layers yet</li>";
    layerDetails.textContent = "No layer selected";
    return;
  }

  const selectedLayer = getSelectedLayer();
  layersList.innerHTML = "";

  editorState.layers
    .slice()
    .reverse()
    .forEach((layer, index) => {
      const item = document.createElement("li");
      item.textContent = `${editorState.layers.length - index}. ${layer.name}`;
      item.style.cursor = "pointer";
      item.style.color = layer.id === editorState.selectedLayerId ? "#ffffff" : "";
      item.addEventListener("click", () => selectLayer(layer.id));
      layersList.appendChild(item);
    });

  if (!selectedLayer) {
    layerDetails.textContent = "No layer selected";
    return;
  }

  layerDetails.innerHTML = [
    `Selected: ${selectedLayer.name}`,
    `Position: ${Math.round(selectedLayer.x)}, ${Math.round(selectedLayer.y)}`,
    `Size: ${Math.round(selectedLayer.width)} x ${Math.round(selectedLayer.height)}`,
    `Rotation: ${selectedLayer.rotation}deg`
  ].join("<br>");
}

function renderLayers() {
  layerSurface.innerHTML = "";

  editorState.layers.forEach((layer) => {
    const layerElement = document.createElement("div");
    layerElement.className = "canvas-layer";
    if (layer.id === editorState.selectedLayerId) {
      layerElement.classList.add("selected");
    }

    layerElement.style.left = `${layer.x}px`;
    layerElement.style.top = `${layer.y}px`;
    layerElement.style.width = `${layer.width}px`;
    layerElement.style.height = `${layer.height}px`;
    layerElement.style.transform = `rotate(${layer.rotation}deg)`;
    layerElement.dataset.layerId = String(layer.id);

    const image = document.createElement("img");
    image.src = layer.src;
    image.alt = layer.name;
    layerElement.appendChild(image);

    const resizeHandle = document.createElement("div");
    resizeHandle.className = "resize-handle";
    resizeHandle.addEventListener("mousedown", (event) => {
      event.stopPropagation();
      resizeState = {
        layerId: layer.id,
        startX: event.clientX,
        startY: event.clientY,
        startWidth: layer.width,
        startHeight: layer.height
      };
    });
    layerElement.appendChild(resizeHandle);

    layerElement.addEventListener("mousedown", (event) => {
      if (event.target === resizeHandle) {
        return;
      }

      selectLayer(layer.id);
      dragState = {
        layerId: layer.id,
        startX: event.clientX,
        startY: event.clientY,
        startLayerX: layer.x,
        startLayerY: layer.y
      };
    });

    layerElement.addEventListener("click", () => {
      selectLayer(layer.id);
    });

    layerSurface.appendChild(layerElement);
  });

  renderLayerList();
  updatePlaceholder();
}

function showImage(file) {
  if (!file || file.type !== "image/png") {
    window.alert("Please drop a PNG image.");
    return;
  }

  const imageUrl = URL.createObjectURL(file);
  const canvasSize = getCanvasSize();
  const newLayer = {
    id: layerIdCounter++,
    name: file.name,
    src: imageUrl,
    x: Math.max(0, (canvasSize.width - 220) / 2),
    y: Math.max(0, (canvasSize.height - 220) / 2),
    width: Math.min(220, canvasSize.width),
    height: Math.min(220, canvasSize.height),
    rotation: 0
  };

  editorState.layers.push(newLayer);
  editorState.selectedLayerId = newLayer.id;
  renderLayers();
}

function stopBrowserDefaults(event) {
  event.preventDefault();
  event.stopPropagation();
}

["dragenter", "dragover"].forEach((eventName) => {
  canvasArea.addEventListener(eventName, (event) => {
    stopBrowserDefaults(event);
    canvasArea.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  canvasArea.addEventListener(eventName, (event) => {
    stopBrowserDefaults(event);
    canvasArea.classList.remove("drag-over");
  });
});

canvasArea.addEventListener("drop", (event) => {
  const file = event.dataTransfer.files[0];
  showImage(file);
});

window.addEventListener("mousemove", (event) => {
  const canvasSize = getCanvasSize();

  if (dragState) {
    const layer = editorState.layers.find((item) => item.id === dragState.layerId);
    if (!layer) {
      return;
    }

    const nextX = dragState.startLayerX + (event.clientX - dragState.startX);
    const nextY = dragState.startLayerY + (event.clientY - dragState.startY);
    layer.x = clamp(nextX, 0, Math.max(0, canvasSize.width - layer.width));
    layer.y = clamp(nextY, 0, Math.max(0, canvasSize.height - layer.height));
    renderLayers();
  }

  if (resizeState) {
    const layer = editorState.layers.find((item) => item.id === resizeState.layerId);
    if (!layer) {
      return;
    }

    const nextWidth = resizeState.startWidth + (event.clientX - resizeState.startX);
    const nextHeight = resizeState.startHeight + (event.clientY - resizeState.startY);
    layer.width = clamp(nextWidth, 40, canvasSize.width - layer.x);
    layer.height = clamp(nextHeight, 40, canvasSize.height - layer.y);
    renderLayers();
  }
});

window.addEventListener("mouseup", () => {
  dragState = null;
  resizeState = null;
});

presetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setPreset(button.dataset.preset);
  });
});

setPreset("handheld");
