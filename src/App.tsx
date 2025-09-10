import { useState, useRef, useCallback } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL, fetchFile } from '@ffmpeg/util';
import { useDropzone } from 'react-dropzone';
import { Download, Play, Pause, Settings, FileVideo, Image, Archive } from 'lucide-react';
import JSZip from 'jszip';

interface ProcessedFile {
  name: string;
  url: string;
  type: 'webp';
  width?: number;
  height?: number;
}

interface ProcessingSettings {
  webpQuality: number;
  scale: number;
}

interface SpriteMetadata {
  originalVideo: {
    name: string;
    size: number;
  };
  processing: {
    webpQuality: number;
    scale: number;
    processedAt: string;
  };
  output: {
    totalFrames: number;
    frameNames: string[];
    dimensions?: {
      width: number;
      height: number;
    };
    format: 'webp';
    totalSize: number;
  };
}

function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [processedFiles, setProcessedFiles] = useState<ProcessedFile[]>([]);
  const [spriteMetadata, setSpriteMetadata] = useState<SpriteMetadata | null>(null);
  const [settings, setSettings] = useState<ProcessingSettings>({
    webpQuality: 80,
    scale: 50,
  });
  
  const ffmpegRef = useRef(new FFmpeg());

  const load = async () => {
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
    const ffmpeg = ffmpegRef.current;
    
    ffmpeg.on('log', ({ message }) => {
      console.log(message);
    });
    
    ffmpeg.on('progress', ({ progress }) => {
      setProgress(Math.round(progress * 100));
    });
    
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
    
    setIsLoaded(true);
  };

  const processVideo = async (file: File) => {
    if (!isLoaded) {
      setProgressMessage('Loading FFmpeg...');
      await load();
    }

    setIsProcessing(true);
    setProgress(0);
    setProgressMessage('Starting video processing...');
    
    const ffmpeg = ffmpegRef.current;
    const fileName = file.name;
    const baseName = fileName.replace(/\.[^/.]+$/, '');
    
    try {
      // Write video file to FFmpeg filesystem
      await ffmpeg.writeFile(fileName, await fetchFile(file));
      
      setProgressMessage('Extracting frames...');
      
      // Extract frames as PNG first (to ensure all frames are extracted)
      await ffmpeg.exec([
        '-i', fileName,
        '-vf', `scale=iw*${settings.scale/100}:ih*${settings.scale/100}`,
        `${baseName}_frame_%04d.png`
      ]);
      
      setProgressMessage('Converting frames to WebP...');
      
      // Get list of extracted PNG frames
      const files = await ffmpeg.listDir('/');
      const frameFiles = files.filter(f => f.name.includes(`${baseName}_frame_`) && f.name.endsWith('.png'))
        .sort((a, b) => a.name.localeCompare(b.name));
      
      if (frameFiles.length === 0) {
        throw new Error('No frames were extracted from the video');
      }
      
      const processedFilesData: ProcessedFile[] = [];
      const BATCH_SIZE = 5; // Smaller batch size to prevent memory issues
      let firstFrameDimensions: { width: number; height: number } | undefined;
      let totalFileSize = 0;
      
      for (let i = 0; i < frameFiles.length; i += BATCH_SIZE) {
        const batch = frameFiles.slice(i, Math.min(i + BATCH_SIZE, frameFiles.length));
        
        setProgressMessage(`Converting batch ${Math.floor(i/BATCH_SIZE) + 1} of ${Math.ceil(frameFiles.length/BATCH_SIZE)} to WebP...`);
        
        for (const frameFile of batch) {
          try {
            const pngName = frameFile.name;
            const webpName = pngName.replace('.png', '.webp');
            
            // Convert PNG to WebP
            await ffmpeg.exec([
              '-i', pngName,
              '-quality', settings.webpQuality.toString(),
              webpName
            ]);
            
            // Read the WebP file and create blob URL
            const webpData = await ffmpeg.readFile(webpName);
            const uint8Array = Uint8Array.from(webpData as Uint8Array);
            const webpBlob = new Blob([uint8Array], { type: 'image/webp' });
            const webpUrl = URL.createObjectURL(webpBlob);
            
            // Get dimensions from first frame
            if (!firstFrameDimensions && processedFilesData.length === 0) {
              try {
                const img = document.createElement('img');
                await new Promise<void>((resolve, reject) => {
                  img.onload = () => {
                    firstFrameDimensions = { width: img.width, height: img.height };
                    resolve();
                  };
                  img.onerror = reject;
                  img.src = webpUrl;
                });
              } catch (dimError) {
                console.warn('Failed to get image dimensions:', dimError);
              }
            }
            
            totalFileSize += webpBlob.size;
            
            processedFilesData.push({
              name: webpName,
              url: webpUrl,
              type: 'webp',
              width: firstFrameDimensions?.width,
              height: firstFrameDimensions?.height
            });
            
            // Immediately clean up both PNG and WebP files to free memory
            await ffmpeg.deleteFile(pngName);
            await ffmpeg.deleteFile(webpName);
            
          } catch (frameError) {
            console.warn(`Failed to process frame ${frameFile.name}:`, frameError);
            // Try to clean up the PNG file even if conversion failed
            try {
              await ffmpeg.deleteFile(frameFile.name);
            } catch (cleanupError) {
              console.warn(`Failed to cleanup PNG ${frameFile.name}:`, cleanupError);
            }
          }
        }
        
        // Update progress
        const processedCount = Math.min(i + BATCH_SIZE, frameFiles.length);
        setProgress(Math.round((processedCount / frameFiles.length) * 100));
        
        // Small delay to allow UI updates and prevent blocking
        await new Promise<void>(resolve => setTimeout(resolve, 100));
      }
      
      // Create metadata
      const metadata: SpriteMetadata = {
        originalVideo: {
          name: fileName,
          size: file.size
        },
        processing: {
          webpQuality: settings.webpQuality,
          scale: settings.scale,
          processedAt: new Date().toISOString()
        },
        output: {
          totalFrames: processedFilesData.length,
          frameNames: processedFilesData.map(f => f.name).sort(),
          dimensions: firstFrameDimensions,
          format: 'webp',
          totalSize: totalFileSize
        }
      };
      
      // Clean up original video file
      try {
        await ffmpeg.deleteFile(fileName);
      } catch (cleanupError) {
        console.warn('Failed to clean up video file:', cleanupError);
      }
      
      if (processedFilesData.length === 0) {
        throw new Error('No frames were successfully processed');
      }
      
      setProcessedFiles(processedFilesData);
      setSpriteMetadata(metadata);
      setProgressMessage(`Successfully processed ${processedFilesData.length} frames!`);
      
    } catch (error) {
      console.error('Error processing video:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setProgressMessage(`Error processing video: ${errorMessage}. Try reducing quality or scale settings.`);
      
      // Clean up any remaining files
      try {
        const files = await ffmpeg.listDir('/');
        const tempFiles = files.filter(f => f.name.includes(baseName) || f.name === fileName);
        for (const tempFile of tempFiles) {
          try {
            await ffmpeg.deleteFile(tempFile.name);
          } catch (cleanupError) {
            console.warn(`Failed to cleanup ${tempFile.name}:`, cleanupError);
          }
        }
      } catch (listError) {
        console.warn('Failed to list files for cleanup:', listError);
      }
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      processVideo(acceptedFiles[0]);
    }
  }, [isLoaded, settings]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'video/*': ['.mp4', '.mov', '.avi', '.mkv', '.webm']
    },
    maxFiles: 1,
    disabled: isProcessing
  });

  const downloadAll = () => {
    processedFiles.forEach((file, index) => {
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      // Add small delay between downloads to avoid browser blocking
      setTimeout(() => {}, index * 100);
    });
  };

  const downloadAsZip = async () => {
    if (processedFiles.length === 0) return;
    
    setProgressMessage('Creating ZIP archive...');
    
    try {
      const zip = new JSZip();
      
      // Add metadata.json file
      if (spriteMetadata) {
        setProgressMessage('Adding metadata...');
        const metadataJson = JSON.stringify(spriteMetadata, null, 2);
        zip.file('metadata.json', metadataJson);
      }
      
      // Add each WebP file to the ZIP
      for (let i = 0; i < processedFiles.length; i++) {
        const file = processedFiles[i];
        setProgressMessage(`Adding frame ${i + 1} of ${processedFiles.length} to ZIP...`);
        
        // Fetch the blob data from the URL
        const response = await fetch(file.url);
        const blob = await response.blob();
        
        // Add to ZIP with original filename
        zip.file(file.name, blob);
      }
      
      setProgressMessage('Generating ZIP file...');
      
      // Generate the ZIP file with better compression
      const zipBlob = await zip.generateAsync({ 
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: {
          level: 6
        }
      });
      
      // Create download link with descriptive filename
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      const videoBaseName = spriteMetadata?.originalVideo.name.replace(/\.[^/.]+$/, '') || 'video';
      a.download = `${videoBaseName}_frames.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      // Clean up
      URL.revokeObjectURL(url);
      setProgressMessage(`Successfully downloaded ${processedFiles.length} frames with metadata as ZIP!`);
      
    } catch (error) {
      console.error('Error creating ZIP:', error);
      setProgressMessage('Error creating ZIP file. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute inset-0 bg-gradient-to-br from-purple-900/20 via-blue-900/20 to-black" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-gradient-to-br from-[#6652ff]/30 to-transparent rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-600/20 to-transparent rounded-full blur-3xl" />
      
      <div className="relative z-10 container mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-medium text-white mb-4 tracking-tight">
            Sprites
          </h1>
          <p className="text-xl text-white/80 mb-2">
            Video Frame Processor
          </p>
          <p className="text-lg text-[#6652ff] font-medium">
            Convert videos to optimized WebP frame sequences in your browser
          </p>
        </div>

        {/* Settings Panel */}
        <div className="backdrop-blur-md bg-black/40 border border-white/10 rounded-[24px] p-6 mb-6 shadow-xl">
          <h2 className="text-xl font-medium text-white mb-4 flex items-center">
            <Settings className="mr-2 text-[#6652ff]" size={20} />
            Processing Settings
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-white/80 mb-3">
                WebP Quality (1-100)
              </label>
              <input
                type="range"
                min="1"
                max="100"
                value={settings.webpQuality}
                onChange={(e) => setSettings(prev => ({ ...prev, webpQuality: parseInt(e.target.value) }))}
                className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                disabled={isProcessing}
              />
              <span className="text-sm text-[#6652ff] font-medium">{settings.webpQuality}%</span>
            </div>
            <div>
              <label className="block text-sm font-medium text-white/80 mb-3">
                Scale (1-100)
              </label>
              <input
                type="range"
                min="1"
                max="100"
                value={settings.scale}
                onChange={(e) => setSettings(prev => ({ ...prev, scale: parseInt(e.target.value) }))}
                className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                disabled={isProcessing}
              />
              <span className="text-sm text-[#6652ff] font-medium">{settings.scale}%</span>
            </div>
          </div>
        </div>

        {/* Upload Area */}
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-[24px] p-12 text-center cursor-pointer transition-all duration-300 backdrop-blur-md ${
            isDragActive
              ? 'border-[#6652ff] bg-[#6652ff]/10'
              : 'border-white/20 bg-black/20 hover:border-[#6652ff]/50 hover:bg-black/30'
          } ${isProcessing ? 'cursor-not-allowed opacity-50' : ''}`}
        >
          <input {...getInputProps()} />
          <FileVideo className="mx-auto mb-4 text-[#6652ff]" size={48} />
          {isDragActive ? (
            <p className="text-[#6652ff] text-lg font-medium">Drop your video here...</p>
          ) : (
            <div>
              <p className="text-white text-lg mb-2 font-medium">
                {isProcessing ? 'Processing video...' : 'Drag & drop a video file here, or click to select'}
              </p>
              <p className="text-white/60 text-sm">
                Supports MP4, MOV, AVI, MKV, WebM
              </p>
            </div>
          )}
        </div>

        {/* Progress */}
        {(isProcessing || progressMessage) && (
          <div className="backdrop-blur-md bg-black/40 border border-white/10 rounded-[24px] p-6 mt-6 shadow-xl">
            <div className="flex items-center mb-4">
              {isProcessing ? (
                <Play className="mr-2 text-[#6652ff]" size={20} />
              ) : (
                <Pause className="mr-2 text-green-400" size={20} />
              )}
              <h3 className="text-lg font-medium text-white">Processing Status</h3>
            </div>
            <div className="mb-2">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-white/80">{progressMessage}</span>
                {isProcessing && <span className="text-sm text-[#6652ff] font-medium">{progress}%</span>}
              </div>
              {isProcessing && (
                <div className="w-full bg-white/20 rounded-full h-2">
                  <div
                    className="bg-gradient-to-r from-[#6652ff] to-purple-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Metadata Display */}
        {spriteMetadata && (
          <div className="backdrop-blur-md bg-black/40 border border-white/10 rounded-[24px] p-6 mt-6 shadow-xl">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center">
              <Settings className="mr-2 text-[#6652ff]" size={20} />
              Sprite Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="bg-white/5 border border-white/10 p-4 rounded-[16px]">
                <h4 className="font-medium text-white mb-2">Original Video</h4>
                <p className="text-white/80">{spriteMetadata.originalVideo.name}</p>
                <p className="text-[#6652ff] text-xs mt-1">{(spriteMetadata.originalVideo.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-[16px]">
                <h4 className="font-medium text-white mb-2">Frames</h4>
                <p className="text-white/80">{spriteMetadata.output.totalFrames} frames</p>
                <p className="text-[#6652ff] text-xs mt-1">{(spriteMetadata.output.totalSize / 1024 / 1024).toFixed(2)} MB total</p>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-[16px]">
                <h4 className="font-medium text-white mb-2">Dimensions</h4>
                <p className="text-white/80">
                  {spriteMetadata.output.dimensions ? 
                    `${spriteMetadata.output.dimensions.width} × ${spriteMetadata.output.dimensions.height}` : 
                    'Unknown'}
                </p>
                <p className="text-[#6652ff] text-xs mt-1">Scale: {spriteMetadata.processing.scale}%</p>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-[16px]">
                <h4 className="font-medium text-white mb-2">Quality</h4>
                <p className="text-white/80">WebP {spriteMetadata.processing.webpQuality}%</p>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-[16px] md:col-span-2 lg:col-span-1">
                <h4 className="font-medium text-white mb-2">Processed</h4>
                <p className="text-white/80 text-xs">{new Date(spriteMetadata.processing.processedAt).toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {processedFiles.length > 0 && (
          <div className="backdrop-blur-md bg-black/40 border border-white/10 rounded-[24px] p-6 mt-6 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-medium text-white flex items-center">
                <Image className="mr-2 text-[#6652ff]" size={20} />
                Processed Frames ({processedFiles.length})
              </h3>
              <div className="flex gap-3">
                <button
                  onClick={downloadAsZip}
                  className="flex items-center px-6 py-3 bg-[#6652ff] text-white rounded-[100px] hover:bg-[#5541e6] transition-all duration-300 backdrop-blur-md font-medium"
                >
                  <Archive className="mr-2" size={16} />
                  Download as ZIP
                </button>
                <button
                  onClick={downloadAll}
                  className="flex items-center px-6 py-3 bg-white/10 text-white rounded-[100px] hover:bg-white/20 border border-white/20 transition-all duration-300 backdrop-blur-md font-medium"
                >
                  <Download className="mr-2" size={16} />
                  Download All
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
              {processedFiles.map((file, index) => (
                <div key={index} className="group relative">
                  <img
                    src={file.url}
                    alt={file.name}
                    className="w-full h-20 object-cover rounded-[12px] border border-white/10 group-hover:border-[#6652ff]/50 transition-all duration-300"
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-[12px] transition-all duration-300 flex items-center justify-center">
                    <a
                      href={file.url}
                      download={file.name}
                      className="opacity-0 group-hover:opacity-100 p-2 bg-[#6652ff] text-white rounded-full shadow-lg hover:bg-[#5541e6] transition-all duration-300"
                    >
                      <Download size={16} />
                    </a>
                  </div>
                  <p className="text-xs text-white/60 mt-2 truncate">{file.name}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-12 space-y-4">
          <p className="text-white/60 text-sm">
            All processing happens in your browser. No files are uploaded to any server.
          </p>
          <div className="flex items-center justify-center gap-2 text-white/80">
            <span className="text-sm">Made with</span>
            <span className="text-red-400 text-lg">❤️</span>
            <span className="text-sm">by</span>
            <a 
              href="https://fueled.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-[#6652ff] hover:text-[#5541e6] font-medium transition-colors duration-200"
            >
              fueled
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
