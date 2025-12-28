import { Group, Rect, IText, FabricObjectProps, GroupProps } from 'fabric';

export class StickyNote extends Group {
    static type = 'sticky-note';

    private background: Rect;
    private text: IText;

    constructor(text: string = 'Sticky Note', options: Partial<GroupProps> = {}) {
        const width = options.width || 200;
        const height = options.height || 200;
        const fill = options.fill || '#fef08a';

        const background = new Rect({
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
            width: width,
            height: height,
            fill: fill,
            stroke: '#eab308',
            strokeWidth: 1,
            rx: 4,
            ry: 4,
            shadow: {
                color: 'rgba(0,0,0,0.15)',
                blur: 12,
                offsetX: 6,
                offsetY: 6,
                nonScaling: true
            } as any
        });

        const textElement = new IText(text, {
            fontSize: 18,
            fontFamily: 'Inter, sans-serif',
            textAlign: 'center',
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
            width: Math.max(width - 40, 1),
            splitByGrapheme: true,
            fill: '#422006', // Dark brown for yellow sticky
        });

        super([background, textElement], {
            ...options,
            originX: 'center',
            originY: 'center',
            subTargetCheck: false, // Prevent selecting sub-objects directly
            interactive: true,
        });

        this.type = 'sticky-note';
        this.background = background;
        this.text = textElement;
        this.text.set({
            selectable: false, // Prevent moving text separately
            evented: false,    // Let the group handle events
            hasControls: false,
            hasBorders: false,
        });
        this.background.set({
            selectable: false,
            evented: false,
        });

        // Ensure text stays centered when resized
        this.on('scaling', () => {
            this.rescale();
        });
    }

    private rescale() {
        const width = this.getScaledWidth();
        const height = this.getScaledHeight();

        // We don't want the text to look stretched, so we reset its scale and re-center
        // Since the group and children are center-origined, left/top 0 is the center.
        this.text.set({
            left: 0,
            top: 0,
            scaleX: 1 / this.scaleX!,
            scaleY: 1 / this.scaleY!,
            width: Math.max(width - 40, 1) * (1 / this.scaleX!),
        });
    }

    public enterEditing() {
        const canvas = this.canvas;
        if (!canvas) return;

        // Ensure the text object is selectable for editing
        this.text.selectable = true;
        this.text.evented = true;

        // Set the text as the active object
        canvas.setActiveObject(this.text);
        this.text.enterEditing();
        this.text.selectAll();
        canvas.renderAll();

        // When editing is finished, select the group again
        this.text.once('editing:exited', () => {
            canvas.setActiveObject(this);
            canvas.renderAll();
        });
    }

    public getBackground(): Rect {
        return this.background;
    }

    public getText(): IText {
        return this.text;
    }
}
