# Video to Spritesheet Converter

A bash script that extracts frames from video files and converts them to optimized WebP format for web-based sprite animations.

## Features

- **Multi-format Support**: Processes MP4, MOV, AVI, MKV, and WebM video files
- **Batch Processing**: Handles multiple videos in a directory automatically
- **WebP Optimization**: Converts frames to WebP with configurable quality and scaling
- **Organized Output**: Creates separate directories for each video's frames
- **Configurable Settings**: Adjust quality and scale via environment variables

## Prerequisites

You must have the following tools installed:

### macOS (using Homebrew)
```bash
brew install ffmpeg imagemagick
```

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install ffmpeg imagemagick
```

### CentOS/RHEL/Fedora
```bash
# Fedora
sudo dnf install ffmpeg ImageMagick

# CentOS/RHEL (requires EPEL repository)
sudo yum install epel-release
sudo yum install ffmpeg ImageMagick
```

## Usage

### Basic Usage
```bash
./create_spritesheet.sh /path/to/your/videos
```

### With Custom Settings
```bash
# High quality WebP (90) with 75% scaling
WEBP_QUALITY=90 SCALE=75 ./create_spritesheet.sh /path/to/your/videos

# Lower quality for smaller files
WEBP_QUALITY=60 SCALE=25 ./create_spritesheet.sh /path/to/your/videos
```

### Make Script Executable
If you get a permission error, make the script executable:
```bash
chmod +x create_spritesheet.sh
```

## Configuration Options

The script supports the following environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `WEBP_QUALITY` | 80 | WebP compression quality (0-100, higher = better quality) |
| `SCALE` | 50 | Scale percentage for output frames (e.g., 50 = 50% of original size) |

## Output Structure

For a video file named `WP_Loop_V2.mp4`, the script will create:

```
your-video-directory/
├── WP_Loop_V2.mp4                    # Original video
└── WP_Loop_V2_frames/                # Generated frames directory
    ├── frame_0001.png                # Original PNG frames
    ├── frame_0001.webp               # Optimized WebP frames
    ├── frame_0002.png
    ├── frame_0002.webp
    └── ...
```

## Supported Video Formats

- **MP4** (`.mp4`)
- **MOV** (`.mov`) 
- **AVI** (`.avi`)
- **MKV** (`.mkv`)
- **WebM** (`.webm`)

## Example Workflows

### For Web Sprite Animations
```bash
# Create lightweight sprites for web
WEBP_QUALITY=75 SCALE=40 ./create_spritesheet.sh ./animations
```

### For High-Quality Presentations
```bash
# Maintain higher quality and size
WEBP_QUALITY=95 SCALE=80 ./create_spritesheet.sh ./presentation-videos
```

### For Mobile-Optimized Sprites
```bash
# Very small file sizes for mobile
WEBP_QUALITY=60 SCALE=30 ./create_spritesheet.sh ./mobile-animations
```

## Using the Output

Once processed, you can use the WebP frames in your web applications:

### CSS Animation Example
```css
.sprite-animation {
    width: 200px;
    height: 150px;
    background-image: url('frames/frame_0001.webp');
    animation: sprite-loop 2s infinite;
}

@keyframes sprite-loop {
    0% { background-image: url('frames/frame_0001.webp'); }
    25% { background-image: url('frames/frame_0002.webp'); }
    50% { background-image: url('frames/frame_0003.webp'); }
    /* ... continue for all frames ... */
}
```

### JavaScript Animation Example
```javascript
const frames = [
    'frames/frame_0001.webp',
    'frames/frame_0002.webp',
    // ... add all frame paths
];

let currentFrame = 0;
const imageElement = document.getElementById('sprite');

setInterval(() => {
    imageElement.src = frames[currentFrame];
    currentFrame = (currentFrame + 1) % frames.length;
}, 100); // Change frame every 100ms
```

## Troubleshooting

### "Command not found" errors
Make sure `ffmpeg` and `imagemagick` are properly installed and in your PATH:
```bash
which ffmpeg
which magick
```

### Permission denied
Make the script executable:
```bash
chmod +x create_spritesheet.sh
```

### Large file sizes
Reduce the `WEBP_QUALITY` or `SCALE` values:
```bash
WEBP_QUALITY=60 SCALE=25 ./create_spritesheet.sh /path/to/videos
```

### Processing very long videos
The script extracts every frame, which can create thousands of files for long videos. Consider:
- Using shorter video clips
- Reducing frame rate with ffmpeg options (requires script modification)
- Using lower scale values to reduce file sizes

## Performance Tips

- **Smaller scale values** significantly reduce processing time and output file sizes
- **Lower WebP quality** creates smaller files but may reduce visual quality
- **SSD storage** will process frames much faster than traditional hard drives
- **Sufficient RAM** helps when processing many large frames simultaneously

## License

This script is provided as-is for educational and development purposes.

