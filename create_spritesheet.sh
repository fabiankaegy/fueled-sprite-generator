#!/bin/bash

# Ensure dependencies are installed
if ! command -v ffmpeg &>/dev/null || ! command -v magick &>/dev/null; then
    echo "Error: ffmpeg and ImageMagick (magick) must be installed."
    exit 1
fi

# Check if a directory is provided
if [ "$#" -ne 1 ]; then
    echo "Usage: $0 <directory-of-videos>"
    exit 1
fi

# Use default quality if WEBP_QUALITY not provided
WEBP_QUALITY=${WEBP_QUALITY:-80}

# Use default scale percentage if SCALE not provided
SCALE=${SCALE:-50}

VIDEO_DIR="$1"

# Supported video formats
VIDEO_EXTENSIONS=("mp4" "mov" "avi" "mkv" "webm")

# Loop through video files in the directory
for ext in "${VIDEO_EXTENSIONS[@]}"; do
    for VIDEO_FILE in "$VIDEO_DIR"/*.$ext; do
        [ -e "$VIDEO_FILE" ] || continue  # Skip if no files found

        BASENAME=$(basename "$VIDEO_FILE" | sed 's/\.[^.]*$//')
        FRAME_DIR="${VIDEO_DIR}/${BASENAME}_frames"
        

        # Create directory for frames
        mkdir -p "$FRAME_DIR"

        echo "Processing $VIDEO_FILE ..."

        # Extract frames using ffmpeg
        ffmpeg -i "$VIDEO_FILE" "$FRAME_DIR/frame_%04d.png"
        # Example usage:
        # ./create_spritesheet.sh /path/to/videos

        # Convert PNG frames to WebP format
        echo "Converting frames to WebP format..."

        echo "Using WebP quality: $WEBP_QUALITY"
        for PNG_FILE in "$FRAME_DIR"/*.png; do
            WEBP_FILE="${PNG_FILE%.png}.webp"
            # Use default scale percentage if SCALE not provided
            magick "$PNG_FILE" -resize "${SCALE}%" -quality "$WEBP_QUALITY" "$WEBP_FILE"
            
            # Delete PNG file after successful WebP conversion
            if [ -f "$WEBP_FILE" ]; then
                rm "$PNG_FILE"
                echo "Deleted: $(basename "$PNG_FILE")"
            else
                echo "Warning: Failed to create WebP file for $(basename "$PNG_FILE")"
            fi
        done
        echo "Frame conversion to WebP complete"
    done
done

echo "Processing complete!"

