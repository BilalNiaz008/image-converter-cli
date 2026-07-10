#!/usr/bin/env node

const { program } = require('commander');
const path = require('path');
const fs = require('fs').promises;
const { convertImage, getSupportedFormats, convertPdfToImages, isPdfPath } = require('./converter');
const { buildOperations } = require('./operations');

const INPUT_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.tiff', '.tif', '.avif',
  '.bmp', '.svg', '.ico', '.heic', '.heif',
  '.cr2', '.nef', '.arw', '.dng', '.raw', '.psd', '.pdf'
];
const OUTPUT_EXTENSIONS = [...INPUT_EXTENSIONS, '.pdf'];

// Maps input extensions to their own output format, for --optimize without --format.
const EXT_TO_FORMAT = {
  '.jpg': 'jpg', '.jpeg': 'jpg', '.png': 'png', '.webp': 'webp',
  '.gif': 'gif', '.tif': 'tiff', '.tiff': 'tiff', '.avif': 'avif', '.bmp': 'bmp'
};

program
  .name('imgconvert')
  .description('Convert images between formats (JPG, PNG, WebP, GIF, TIFF, AVIF, PDF, BMP, etc.)')
  .version('1.0.0');

program
  .argument('<input>', 'Path to image file or folder containing images')
  .option('-o, --output <path>', 'Output file path or folder (default: same as input with new extension)')
  .option('-f, --format <type>', `Output format: ${getSupportedFormats().join(', ')}`)
  .option('-q, --quality <number>', 'Quality for lossy formats (1-100)', '90')
  .option('-r, --recursive', 'Process subfolders when input is a directory')
  .option('-O, --optimize', 'Reduce file size without visible quality loss (web-optimized encoder settings)')
  // Resizing (sharp uses Lanczos3 resampling by default — quality is not sacrificed for speed)
  .option('--width <number>', 'Resize to width in pixels (keeps aspect ratio; Lanczos3 resampling)')
  .option('--height <number>', 'Resize to height in pixels (keeps aspect ratio)')
  .option('--resize <WxH|N%>', 'Resize to dimensions (e.g. 800x600) or by percentage (e.g. 50%)')
  .option('--fit <mode>', 'How resized image fits target dims: cover, contain, fill, inside, outside (default: inside)')
  .option('--no-enlarge', 'Do not enlarge images smaller than the target size')
  // Rotation
  .option('--rotate <degrees>', 'Rotate by angle (90, 180, 270, or any arbitrary angle)')
  .option('--flip', 'Flip vertically')
  .option('--flop', 'Flop horizontally (mirror)')
  // Cropping / extraction
  .option('--crop <WxH+X+Y>', 'Extract a region, e.g. 300x300+50+50 (300x300 starting at 50,50)')
  .option('--crop-strategy <strategy>', 'Smart crop: attention or entropy (requires target dimensions)')
  .option('--trim', 'Auto-trim boring borders/whitespace from edges')
  // Compositing / watermark
  .option('--watermark <path>', 'Overlay an image as watermark')
  .option('--watermark-position <position>', 'top-left, top-right, bottom-left, bottom-right, center (default: bottom-right)')
  .option('--watermark-opacity <number>', 'Watermark opacity 0-100 (default: 50)')
  // Color & correction
  .option('--grayscale', 'Convert to grayscale')
  .option('--gamma <value>', 'Apply gamma correction (1.0-3.0, e.g. 2.2)')
  .option('--negate', 'Produce a negative of the image')
  .option('--normalize', 'Enhance contrast by stretching luminance')
  .option('--sharpen', 'Apply mild sharpening')
  .option('--blur <sigma>', 'Apply Gaussian blur (sigma 0.3-1000, e.g. 5)')
  .option('--tint <hex>', 'Tint image with a color, e.g. "#FF0000"')
  // Metadata
  .option('--keep-metadata', 'Preserve EXIF, ICC profile and other metadata')
  .option('--strip-metadata', 'Remove all metadata (this is the default behavior)')
  .action(async (input, options, command) => {
    const optimize = Boolean(options.optimize);

    let ops;
    try {
      ops = buildOperations(options);
    } catch (err) {
      console.error('Error:', err.message);
      process.exit(1);
    }

    const format = (options.format || '').toLowerCase();
    if (format && !getSupportedFormats().includes(format)) {
      console.error('Error: unsupported format. Use one of:', getSupportedFormats().join(', '));
      process.exit(1);
    }
    if (!format && !optimize && !ops) {
      console.error('Error: --format is required. Use one of:', getSupportedFormats().join(', '));
      process.exit(1);
    }

    // With --optimize and no explicit -q, pass null so the converter picks
    // per-format optimized defaults (jpeg/webp/png 80, avif 60).
    const qualityExplicit = command.getOptionValueSource('quality') === 'cli';
    const quality = qualityExplicit || !optimize
      ? Math.max(1, Math.min(100, parseInt(options.quality, 10) || 90))
      : null;

    try {
      const stat = await fs.stat(input);
      const isDir = stat.isDirectory();
      const files = isDir
        ? await getImageFiles(input, options.recursive)
        : [input];

      if (files.length === 0) {
        console.error('No image files found.');
        process.exit(1);
      }

      const outputPath = options.output;
      let outIsDir = false;
      if (outputPath) {
        try {
          const outStat = await fs.stat(outputPath);
          outIsDir = outStat.isDirectory();
        } catch {
          outIsDir = !OUTPUT_EXTENSIONS.includes(path.extname(outputPath).toLowerCase());
        }
      }

      let totalConverted = 0;
      let totalInBytes = 0;
      let totalOutBytes = 0;
      for (const file of files) {
        // With --optimize or processing flags, --format may be omitted: keep each file's own format.
        let fileFormat = format;
        if (!fileFormat) {
          fileFormat = EXT_TO_FORMAT[path.extname(file).toLowerCase()];
          if (!fileFormat) {
            if (!isDir) {
              console.error(`Error: cannot write ${file} back in its own format. Pass --format to convert it.`);
              process.exit(1);
            }
            console.warn(`Skipping ${file} (cannot write this format; pass --format to convert)`);
            continue;
          }
        }
        const outPath = resolveOutputPath(file, input, isDir, outputPath, fileFormat, outIsDir);
        await fs.mkdir(path.dirname(outPath), { recursive: true });
        if (isPdfPath(file)) {
          const outputDir = path.dirname(outPath);
          const baseName = path.basename(outPath, path.extname(outPath));
          const outPaths = await convertPdfToImages(file, outputDir, baseName, fileFormat, quality, optimize, ops);
          for (const p of outPaths) console.log(`${file} (page) → ${p}`);
          totalConverted += outPaths.length;
        } else {
          await convertImage(file, outPath, fileFormat, quality, optimize, ops);
          if (optimize) {
            const inSize = (await fs.stat(file)).size;
            const outSize = (await fs.stat(outPath)).size;
            totalInBytes += inSize;
            totalOutBytes += outSize;
            console.log(`${file} → ${outPath} (${formatBytes(inSize)} → ${formatBytes(outSize)}, ${percentChange(inSize, outSize)})`);
          } else {
            console.log(`${file} → ${outPath}`);
          }
          totalConverted += 1;
        }
      }
      if (optimize && totalInBytes > 0) {
        console.log(`Done. Converted ${totalConverted} image(s). Saved ${formatBytes(totalInBytes - totalOutBytes)} (${percentChange(totalInBytes, totalOutBytes)}).`);
      } else {
        console.log(`Done. Converted ${totalConverted} image(s).`);
      }
    } catch (err) {
      console.error('Error:', err.message);
      process.exit(1);
    }
  });

async function getImageFiles(dir, recursive) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory() && recursive) {
      files.push(...(await getImageFiles(full, true)));
    } else if (e.isFile() && INPUT_EXTENSIONS.includes(path.extname(e.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files;
}

function resolveOutputPath(filePath, inputBase, inputIsDir, outputOption, format, outputIsDir) {
  const ext = path.extname(filePath);
  const base = path.basename(filePath, ext);
  const dir = path.dirname(filePath);

  let candidate;
  if (!outputOption) {
    candidate = path.join(dir, `${base}.${format}`);
  } else if (outputIsDir) {
    candidate = path.join(outputOption, `${base}.${format}`);
  } else {
    return outputOption;
  }
  // Same format, same folder: avoid overwriting the input (photo.jpg → photo.min.jpg).
  if (path.resolve(candidate).toLowerCase() === path.resolve(filePath).toLowerCase()) {
    candidate = path.join(path.dirname(candidate), `${base}.min.${format}`);
  }
  return candidate;
}

function formatBytes(bytes) {
  if (Math.abs(bytes) >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (Math.abs(bytes) >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function percentChange(inBytes, outBytes) {
  if (!inBytes) return '0%';
  const pct = Math.round(((outBytes - inBytes) / inBytes) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

program.parse();
