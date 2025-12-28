# Smart Whiteboard 3

A modern, feature-rich whiteboard application built with Next.js, Fabric.js v6, Shadcn UI, and React.

## Features

### Drawing Tools
- **Select Tool**: Select, move, resize, and rotate objects on the canvas
- **Rectangle**: Draw rectangles with customizable fill and stroke colors
- **Circle**: Draw circles with customizable fill and stroke colors
- **Triangle**: Draw triangles with customizable fill and stroke colors
- **Line**: Draw straight lines with customizable stroke color and width
- **Text**: Add editable text to the canvas (double-click to edit)
- **Pencil**: Free-hand drawing with customizable color and width
- **Eraser**: Click on objects to remove them from the canvas

### Customization Options
- **Stroke Color**: Choose from 18 preset colors for outlines and lines
- **Fill Color**: Choose from 18 preset colors for shape fills
- **Stroke Width**: Adjust line thickness from 1px to 20px with a slider

### Canvas Controls
- **Undo**: Remove the last added object
- **Zoom In**: Increase canvas zoom level
- **Zoom Out**: Decrease canvas zoom level
- **Reset Zoom**: Return to 100% zoom level
- **Download**: Export the canvas as a PNG image
- **Clear Canvas**: Remove all objects from the canvas

### Design Features
- Modern, premium UI with glassmorphism effects
- Gradient backgrounds and smooth animations
- Responsive design that adapts to window size
- Dark mode support
- Tooltips for all tools and actions
- Color picker popovers for easy color selection

## Technology Stack

- **Next.js 16**: React framework with App Router
- **Fabric.js v6**: Canvas manipulation library
- **Shadcn UI**: Modern component library
- **Tailwind CSS v4**: Utility-first CSS framework
- **TypeScript**: Type-safe development
- **Lucide React**: Beautiful icon library

## Getting Started

### Prerequisites
- Node.js 18+ and npm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Run the development server:
```bash
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000) in your browser

### Building for Production

```bash
npm run build
npm start
```

## Usage

1. **Select a Tool**: Click on any tool icon in the left toolbar
2. **Draw on Canvas**: Click and drag on the white canvas to create shapes
3. **Customize Colors**: Click on the stroke or fill color buttons to open the color picker
4. **Adjust Width**: Use the slider to change the stroke width
5. **Edit Text**: Double-click on text objects to edit them
6. **Move Objects**: Use the Select tool to move, resize, or rotate objects
7. **Download**: Click the download button to save your work as a PNG image

## Keyboard Shortcuts

- **Select Tool**: Click on objects to select them
- **Delete**: Use the eraser tool and click on objects to remove them
- **Zoom**: Use the zoom in/out buttons in the toolbar

## Project Structure

```
smartwhiteboard3/
├── src/
│   ├── app/
│   │   ├── globals.css          # Global styles and Tailwind config
│   │   ├── layout.tsx           # Root layout
│   │   └── page.tsx             # Main page
│   ├── components/
│   │   ├── ui/                  # Shadcn UI components
│   │   └── whiteboard.tsx       # Main whiteboard component
│   └── lib/
│       └── utils.ts             # Utility functions
├── public/                      # Static assets
└── package.json                 # Dependencies and scripts
```

## Features in Detail

### Fabric.js v6 Integration
This application uses the latest version of Fabric.js (v6), which includes:
- Modern API with improved TypeScript support
- Better performance and rendering
- Enhanced object manipulation
- Improved event handling

### Responsive Design
- Canvas automatically resizes to fit the window
- Maintains aspect ratio and zoom level
- Mobile-friendly interface (optimized for desktop)

### Premium UI/UX
- Glassmorphism effects with backdrop blur
- Smooth transitions and hover effects
- Gradient backgrounds
- Professional color palette
- Intuitive tool organization

## Future Enhancements

Potential features to add:
- Redo functionality
- Layers panel
- More shapes (polygon, star, arrow)
- Image upload and insertion
- Curved lines and arrows
- Collaborative editing (real-time)
- Save/load projects (JSON format)
- Export to SVG
- Grid and snap-to-grid
- Keyboard shortcuts
- History panel

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
