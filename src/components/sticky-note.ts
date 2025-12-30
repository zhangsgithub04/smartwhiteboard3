import { Group, Rect, Textbox, FabricObjectProps, GroupProps, classRegistry } from 'fabric';

export class StickyNote extends Group {
    static type = 'sticky-note';

    private background: Rect;
    private textElement: Textbox;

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

        const textElement = new Textbox(text, {
            fontSize: 18,
            fontFamily: 'Inter, sans-serif',
            textAlign: 'center',
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
            width: Math.max(width - 40, 1),
            splitByGrapheme: true,
            fill: '#422006',
        });

        // Remove layoutManager from options to prevent conflicts
        const { layoutManager, ...cleanOptions } = options as any;

        super([background, textElement], {
            ...cleanOptions,
            originX: 'center',
            originY: 'center',
            subTargetCheck: false,
            interactive: true,
            layout: 'fixed' as any,
        });

        // Manually set layout to prevent layoutManager errors
        (this as any).layoutManager = {
            performLayout: () => { },
            getLayoutResult: () => ({ center: { x: 0, y: 0 }, size: { x: this.width || 0, y: this.height || 0 } }),
            toObject: () => ({ type: 'fixed' })
        };

        this.type = 'sticky-note';
        this.background = background;
        this.textElement = textElement;
        this.textElement.set({
            selectable: false,
            evented: false,
            hasControls: false,
            hasBorders: false,
        });
        this.background.set({
            selectable: false,
            evented: false,
        });

        this.on('scaling', () => {
            this.rescale();
        });
    }

    private rescale() {
        const width = this.getScaledWidth();
        const height = this.getScaledHeight();

        this.textElement.set({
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

        this.textElement.selectable = true;
        this.textElement.evented = true;

        canvas.setActiveObject(this.textElement);
        this.textElement.enterEditing();
        this.textElement.selectAll();
        canvas.renderAll();

        this.textElement.once('editing:exited', () => {
            canvas.setActiveObject(this);
            canvas.renderAll();
        });
    }

    public getBackground(): Rect {
        return this.background;
    }

    public getText(): Textbox {
        return this.textElement;
    }

    // @ts-ignore
    toObject(propertiesToInclude: any[] = []) {
        // Ensure layoutManager has toObject before calling super.toObject
        if ((this as any).layoutManager && typeof (this as any).layoutManager.toObject !== 'function') {
            (this as any).layoutManager.toObject = () => ({ type: 'fixed' });
        }
        return super.toObject([...propertiesToInclude, 'data']);
    }

    static async fromObject(object: any) {
        const objects = await Promise.all(object.objects.map((obj: any) => (classRegistry.getClass(obj.type) as any).fromObject(obj)));
        const sticky = new StickyNote((objects[1] as Textbox).text, object);
        sticky.set(object);
        // Ensure layout manager is set
        (sticky as any).layoutManager = {
            performLayout: () => { },
            getLayoutResult: () => ({ center: { x: 0, y: 0 }, size: { x: sticky.width || 0, y: sticky.height || 0 } }),
            toObject: () => ({ type: 'fixed' })
        };
        return sticky;
    }
}

classRegistry.setClass(StickyNote);
