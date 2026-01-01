
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const toolbar = document.querySelector('.toolbar');

// --- STATE ---
let isDrawing = false;
let currentTool = 'pencil';
let currentColor = '#000000';
let currentStrokeWidth = 2;
let startX, startY;
let drawnElements = [];
let history = [];
let historyIndex = -1;
let selectedElement = null;
let currentPencilStroke = null;

// --- DOM ELEMENTS ---
const pencilButton = document.getElementById('pencil');
const lineButton = document.getElementById('line');
const rectangleButton = document.getElementById('rectangle');
const circleButton = document.getElementById('circle');
const eraserButton = document.getElementById('eraser');
const selectButton = document.getElementById('select');
const colorPicker = document.getElementById('color-picker');
const strokeWidthSlider = document.getElementById('stroke-width');
const undoButton = document.getElementById('undo');
const redoButton = document.getElementById('redo');
const clearButton = document.getElementById('clear');
const exportButton = document.getElementById('export');

// --- FUNCTIONS ---

function getCanvasCoordinates(event) {
    if (event.touches && event.touches.length > 0) {
        const touch = event.touches[0];
        const rect = canvas.getBoundingClientRect();
        return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    }
    return { x: event.offsetX, y: event.offsetY };
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight - toolbar.offsetHeight;
    redrawCanvas();
}

function startDrawing(e) {
    isDrawing = true;
    const { x, y } = getCanvasCoordinates(e);
    startX = x;
    startY = y;

    if (currentTool === 'pencil' || currentTool === 'eraser') {
        currentPencilStroke = {
            tool: currentTool,
            points: [{ x, y }],
            color: currentColor,
            strokeWidth: currentStrokeWidth,
        };
    } else if (currentTool === 'select') {
        selectedElement = getElementAtPosition(x, y);
    }
}

function draw(e) {
    if (!isDrawing) return;
    const { x, y } = getCanvasCoordinates(e);

    if (currentTool === 'pencil' || currentTool === 'eraser') {
        currentPencilStroke.points.push({ x, y });
        redrawCanvas();
    } else if (currentTool === 'select' && selectedElement) {
        const dx = x - startX;
        const dy = y - startY;
        moveElement(selectedElement, dx, dy);
        startX = x;
        startY = y;
        redrawCanvas();
    }
    else {
        redrawCanvas();
        const tempElement = {
            tool: currentTool,
            startX,
            startY,
            endX: x,
            endY: y,
            color: currentColor,
            strokeWidth: currentStrokeWidth,
        };
        drawElement(tempElement);
    }
}

function stopDrawing() {
    if (!isDrawing) return;
    isDrawing = false;

    if (currentTool === 'pencil' || currentTool === 'eraser') {
        drawnElements.push(currentPencilStroke);
        currentPencilStroke = null;
        saveHistory();
    } else if (currentTool !== 'select') {
        const { x, y } = getCanvasCoordinates(event);
        const element = {
            tool: currentTool,
            startX,
            startY,
            endX: x,
            endY: y,
            color: currentColor,
            strokeWidth: currentStrokeWidth,
        };
        drawnElements.push(element);
        saveHistory();
    } else if (selectedElement) {
        saveHistory();
    }

    selectedElement = null;
    redrawCanvas();
}


function redrawCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawnElements.forEach(drawElement);
    if (currentPencilStroke) {
        drawElement(currentPencilStroke);
    }
}

function drawElement(element) {
    ctx.lineWidth = element.strokeWidth;
    ctx.strokeStyle = element.color;
    ctx.globalCompositeOperation = element.tool === 'eraser' ? 'destination-out' : 'source-over';

    const handDrawnOffset = () => (Math.random() - 0.5) * element.strokeWidth * 0.2;

    if (element.tool === 'pencil' || element.tool === 'eraser') {
        ctx.beginPath();
        ctx.moveTo(element.points[0].x, element.points[0].y);
        for (let i = 1; i < element.points.length; i++) {
            ctx.lineTo(element.points[i].x + handDrawnOffset(), element.points[i].y + handDrawnOffset());
        }
        ctx.stroke();
    } else if (element.tool === 'line') {
        ctx.beginPath();
        ctx.moveTo(element.startX, element.startY);
        ctx.lineTo(element.endX + handDrawnOffset(), element.endY + handDrawnOffset());
        ctx.stroke();
    } else if (element.tool === 'rectangle') {
        ctx.beginPath();
        ctx.strokeRect(element.startX, element.startY, element.endX - element.startX, element.endY - element.startY);
    } else if (element.tool === 'circle') {
        const radius = Math.sqrt(Math.pow(element.endX - element.startX, 2) + Math.pow(element.endY - element.startY, 2));
        ctx.beginPath();
        ctx.arc(element.startX, element.startY, radius, 0, 2 * Math.PI);
        ctx.stroke();
    }
}


function getElementAtPosition(x, y) {
    for (let i = drawnElements.length - 1; i >= 0; i--) {
        const element = drawnElements[i];
        if (isPointInsideElement(x, y, element)) {
            return element;
        }
    }
    return null;
}

function isPointInsideElement(x, y, element) {
    const { tool, startX, startY, endX, endY, points, strokeWidth } = element;
    const padding = strokeWidth / 2;

    if (tool === 'rectangle') {
        return x >= startX - padding && x <= endX + padding && y >= startY - padding && y <= endY + padding;
    } else if (tool === 'circle') {
        const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
        const dist = Math.sqrt(Math.pow(x - startX, 2) + Math.pow(y - startY, 2));
        return dist >= radius - padding && dist <= radius + padding;
    } else if (tool === 'line') {
        const distToSegment = (px, py, x1, y1, x2, y2) => {
            const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
            if (l2 === 0) return Math.sqrt((px - x1) * (px - x1) + (py - y1) * (py - y1));
            let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
            t = Math.max(0, Math.min(1, t));
            return Math.sqrt(Math.pow(px - (x1 + t * (x2 - x1)), 2) + Math.pow(py - (y1 + t * (y2 - y1)), 2));
        };
        return distToSegment(x, y, startX, startY, endX, endY) <= padding;
    } else if (tool === 'pencil' || tool === 'eraser') {
        for (const point of points) {
            if (Math.sqrt(Math.pow(x - point.x, 2) + Math.pow(y - point.y, 2)) <= padding) {
                return true;
            }
        }
    }
    return false;
}

function moveElement(element, dx, dy) {
    if (element.tool === 'pencil' || element.tool === 'eraser') {
        element.points.forEach(point => {
            point.x += dx;
            point.y += dy;
        });
    } else {
        element.startX += dx;
        element.startY += dy;
        element.endX += dx;
        element.endY += dy;
    }
}

function saveHistory() {
    history = history.slice(0, historyIndex + 1);
    history.push(JSON.parse(JSON.stringify(drawnElements)));
    historyIndex++;
    updateUndoRedoButtons();
}

function undo() {
    if (historyIndex > 0) {
        historyIndex--;
        drawnElements = JSON.parse(JSON.stringify(history[historyIndex]));
        redrawCanvas();
    } else {
        clearCanvas();
    }
    updateUndoRedoButtons();
}

function redo() {
    if (historyIndex < history.length - 1) {
        historyIndex++;
        drawnElements = JSON.parse(JSON.stringify(history[historyIndex]));
        redrawCanvas();
    }
    updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
    undoButton.disabled = historyIndex <= 0;
    redoButton.disabled = historyIndex >= history.length - 1;
}

function clearCanvas() {
    drawnElements = [];
    history = [];
    historyIndex = -1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    updateUndoRedoButtons();
    saveHistory();
}

function exportAsPNG() {
    const link = document.createElement('a');
    link.download = 'excalidraw-lite-drawing.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function setActiveTool(tool) {
    currentTool = tool;
    const buttons = [pencilButton, lineButton, rectangleButton, circleButton, eraserButton, selectButton];
    buttons.forEach(button => {
        button.classList.toggle('active', button.id === tool);
    });
}

// --- EVENT LISTENERS ---
window.addEventListener('resize', resizeCanvas);
canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseout', stopDrawing);

canvas.addEventListener('touchstart', (e) => { e.preventDefault(); startDrawing(e); }, { passive: false });
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); draw(e); }, { passive: false });
canvas.addEventListener('touchend', (e) => { e.preventDefault(); stopDrawing(e); }, { passive: false });


pencilButton.addEventListener('click', () => setActiveTool('pencil'));
lineButton.addEventListener('click', () => setActiveTool('line'));
rectangleButton.addEventListener('click', () => setActiveTool('rectangle'));
circleButton.addEventListener('click', () => setActiveTool('circle'));
eraserButton.addEventListener('click', () => setActiveTool('eraser'));
selectButton.addEventListener('click', () => setActiveTool('select'));
colorPicker.addEventListener('change', (e) => currentColor = e.target.value);
strokeWidthSlider.addEventListener('input', (e) => currentStrokeWidth = e.target.value);
undoButton.addEventListener('click', undo);
redoButton.addEventListener('click', redo);
clearButton.addEventListener('click', clearCanvas);
exportButton.addEventListener('click', exportAsPNG);

// --- INITIALIZATION ---
resizeCanvas();
setActiveTool('pencil');
saveHistory();
updateUndoRedoButtons();
