class Whiteboard {
    constructor() {
        this.canvas = document.getElementById('whiteboard');
        this.ctx = this.canvas.getContext('2d');
        this.activePointerId = null;
        this.currentTool = 'pen';
        this.init();
    }

    init() {
        this.resizeCanvas();
        this.setupEventListeners();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);
        if (width < 1 || height < 1 ||
            (width === this.canvas.width && height === this.canvas.height)) return;

        // Assigning canvas dimensions clears its drawing and drawing state.
        const snapshot = document.createElement('canvas');
        snapshot.width = this.canvas.width;
        snapshot.height = this.canvas.height;
        snapshot.getContext('2d').drawImage(this.canvas, 0, 0);
        this.stopDrawing();
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx.drawImage(snapshot, 0, 0, width, height);
    }

    setupEventListeners() {
        this.canvas.addEventListener('pointerdown', this.startDrawing.bind(this));
        this.canvas.addEventListener('pointermove', this.draw.bind(this));
        this.canvas.addEventListener('pointerup', this.stopDrawing.bind(this));
        this.canvas.addEventListener('pointercancel', this.stopDrawing.bind(this));
        this.canvas.addEventListener('lostpointercapture', this.stopDrawing.bind(this));

        document.querySelectorAll('.tool').forEach(tool => {
            tool.addEventListener('click', (e) => {
                this.currentTool = e.currentTarget.dataset.tool;
                document.querySelectorAll('.tool').forEach(t => t.classList.remove('active'));
                e.currentTarget.classList.add('active');
            });
        });

        document.getElementById('clearBoard').addEventListener('click', () => this.clear());
        document.getElementById('saveBoard').addEventListener('click', () => this.save());
    }

    drawingPoint(e) {
        const rect = this.canvas.getBoundingClientRect();
        return [
            (e.clientX - rect.left) * this.canvas.width / rect.width,
            (e.clientY - rect.top) * this.canvas.height / rect.height
        ];
    }

    startDrawing(e) {
        // Draw only with the primary contact/button, and keep one stroke
        // active even when the pointer leaves the canvas boundaries.
        if (this.activePointerId !== null || e.button !== 0 || !e.isPrimary) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.activePointerId = e.pointerId;
        this.ctx.beginPath();
        this.ctx.moveTo(...this.drawingPoint(e));
    }

    draw(e) {
        if (e.pointerId !== this.activePointerId) return;
        // A mouse's left button can be released while another button is
        // still pressed without dispatching a pointerup event.
        if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
            this.stopDrawing(e);
            return;
        }
        
        this.ctx.lineTo(...this.drawingPoint(e));
        this.ctx.strokeStyle = this.currentTool === 'eraser' ? '#fff' : document.getElementById('colorPicker').value;
        this.ctx.lineWidth = document.getElementById('brushSize').value;
        this.ctx.lineCap = 'round';
        this.ctx.stroke();
    }

    stopDrawing(e) {
        const pointerId = this.activePointerId;
        if (pointerId === null || (e && e.pointerId !== pointerId)) return;
        this.activePointerId = null;
        this.ctx.closePath();
        if (this.canvas.hasPointerCapture(pointerId)) {
            this.canvas.releasePointerCapture(pointerId);
        }
    }

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    save() {
        const dataUrl = this.canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = 'whiteboard.png';
        link.href = dataUrl;
        link.click();
    }
}

new Whiteboard();
