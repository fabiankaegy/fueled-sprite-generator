# Sprites - Video Frame Processor

A modern React-based web application that processes videos into optimized WebP frame sequences, running entirely in your browser using WebAssembly. Built with Fueled's signature dark design and powered by cutting-edge web technologies.

## Features

- 🎥 **Browser-based Processing**: No server uploads - everything runs locally using FFmpeg.wasm
- 🖼️ **WebP Optimization**: Convert video frames to efficient WebP format
- ⚙️ **Customizable Settings**: Adjust quality (1-100%) and scale (1-100%)  
- 📤 **Drag & Drop Upload**: Easy video file selection with drag-and-drop interface
- 📊 **Real-time Progress**: Live progress tracking during processing
- 💾 **Flexible Downloads**: Download all frames individually or as a convenient ZIP archive
- 🎨 **Fueled Design**: Beautiful dark theme with purple accents matching fueled.com branding
- 🪟 **Glass-morphism UI**: Modern interface with backdrop blur effects and gradients  
- 🚀 **Vercel Ready**: Optimized for deployment on Vercel

## Supported Formats

- **Input**: MP4, MOV, AVI, MKV, WebM
- **Output**: WebP images

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. **Install dependencies**:
```bash
npm install
```

2. **Start development server**:
```bash
npm run dev
```

3. **Open your browser** to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Deployment

### Vercel (Recommended)

This project is optimized for Vercel deployment:

1. **Install Vercel CLI**:
```bash
npm i -g vercel
```

2. **Deploy**:
```bash
vercel
```

Or connect your GitHub repository to Vercel for automatic deployments.

### Other Platforms

The app can be deployed to any static hosting service. Make sure to:
- Serve the built `dist` folder
- Configure the following headers for WebAssembly support:
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: require-corp`

## Usage

1. **Adjust Settings**: Configure WebP quality and scale percentage using the sliders
2. **Upload Video**: Drag and drop a video file or click to select
3. **Processing**: Watch real-time progress as frames are extracted and converted
4. **Review Metadata**: View detailed information about your processed sprite including dimensions, file sizes, and processing settings
5. **Download**: Choose from three download options:
   - **Download as ZIP**: Get all frames plus metadata.json in a convenient ZIP archive (recommended)
   - **Download All**: Download all frames as individual files
   - **Individual Downloads**: Hover over frame thumbnails to download specific frames

## Technical Details

### WebAssembly Integration

The app uses [FFmpeg.wasm](https://ffmpegwasm.netlify.app/) to run FFmpeg directly in the browser:

- **Frame Extraction**: Uses FFmpeg to extract video frames at specified scale
- **Format Conversion**: Converts PNG frames to optimized WebP format
- **Memory Management**: Automatically cleans up intermediate PNG files
- **Progress Tracking**: Real-time progress updates during processing

### Browser Compatibility

Requires browsers with:
- WebAssembly support
- SharedArrayBuffer support (for FFmpeg.wasm)
- Modern JavaScript features (ES2020+)

**Supported Browsers**:
- Chrome 79+
- Firefox 72+ 
- Safari 15.2+
- Edge 79+

### Metadata File

Each ZIP download includes a `metadata.json` file with comprehensive information:

```json
{
  "originalVideo": {
    "name": "video.mp4",
    "size": 15728640
  },
  "processing": {
    "webpQuality": 80,
    "scale": 50,
    "processedAt": "2024-01-15T10:30:00.000Z"
  },
  "output": {
    "totalFrames": 147,
    "frameNames": ["frame_0001.webp", "frame_0002.webp", ...],
    "dimensions": {
      "width": 640,
      "height": 360
    },
    "format": "webp",
    "totalSize": 2048576
  }
}
```

### Performance Considerations

- **Memory Usage**: Large videos may require significant browser memory
- **Processing Time**: Depends on video length and browser performance
- **File Size Limits**: Browser memory limitations may restrict maximum video size

## Project Structure

```
src/
├── App.tsx           # Main application component
├── main.tsx          # Application entry point
├── index.css         # Tailwind CSS imports
└── ...

Configuration:
├── vite.config.ts    # Vite configuration with WebAssembly support
├── vercel.json       # Vercel deployment configuration  
├── tailwind.config.js # Tailwind CSS configuration
└── package.json      # Dependencies and scripts
```

## Environment Variables

No environment variables required - the app runs entirely client-side.

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes
4. Run linting: `npm run lint`
5. Build the project: `npm run build`
6. Submit a pull request

## License

[MIT License](LICENSE)

## Related

This web application is based on the original shell script `create_spritesheet.sh` which provides similar functionality via command-line interface.
