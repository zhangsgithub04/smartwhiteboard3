import { Group, FabricObject, Textbox, GroupProps, util, Point, classRegistry } from 'fabric';

export class EditableShape extends Group {
    static type = 'editable-shape';

    private shape: FabricObject;
    private textElement: Textbox;

    constructor(shape: FabricObject, text: string = '', options: Partial<GroupProps> = {}) {
        // Ensure shape is centered in the group
        shape.set({
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
            selectable: false,
            evented: false,
        });

        const textElement = new Textbox(text, {
            fontSize: 18,
            fontFamily: 'Inter, sans-serif',
            textAlign: 'center',
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
            width: Math.max(shape.width! - 20, 1),
            splitByGrapheme: true,
            fill: '#000000',
            selectable: false,
            evented: false,
            hasControls: false,
            hasBorders: false,
        });

        // Remove layoutManager from options to prevent conflicts
        const { layoutManager, ...cleanOptions } = options as any;

        super([shape, textElement], {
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

        this.type = 'editable-shape';
        this.shape = shape;
        this.textElement = textElement;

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
            width: Math.max(width - 20, 1) * (1 / this.scaleX!),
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
            this.textElement.selectable = false;
            this.textElement.evented = false;
            canvas.setActiveObject(this);
            canvas.renderAll();
        });
    }

    public getShape(): FabricObject {
        return this.shape;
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
        const editable = new EditableShape(objects[0] as FabricObject, (objects[1] as Textbox).text, object);
        editable.set(object);
        // Ensure layout manager is set
        (editable as any).layoutManager = {
            performLayout: () => { },
            getLayoutResult: () => ({ center: { x: 0, y: 0 }, size: { x: editable.width || 0, y: editable.height || 0 } }),
            toObject: () => ({ type: 'fixed' })
        };
        return editable;
    }
}

classRegistry.setClass(EditableShape);
