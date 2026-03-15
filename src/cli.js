#!/usr/bin/env node

const { program } = require('commander');
const path = require('path');
const fs = require('fs').promises;
const { convertImage, getSupportedFormats, convertPdfToImages, isPdfPath } = require('./converter');

const INPUT_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.tiff', '.tif', '.avif',
  '.bmp', '.svg', '.ico', '.heic', '.heif',
  '.cr2', '.nef', '.arw', '.dng', '.raw', '.psd', '.pdf'
];
const OUTPUT_EXTENSIONS = [...INPUT_EXTENSIONS, '.pdf'];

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
  .action(async (input, options) => {
    const format = (options.format || '').toLowerCase();
    if (!format || !getSupportedFormats().includes(format)) {
      console.error('Error: --format is required. Use one of:', getSupportedFormats().join(', '));
      process.exit(1);
    }

    const quality = Math.max(1, Math.min(100, parseInt(options.quality, 10) || 90));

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
      for (const file of files) {
        const outPath = resolveOutputPath(file, input, isDir, outputPath, format, outIsDir);
        await fs.mkdir(path.dirname(outPath), { recursive: true });
        if (isPdfPath(file)) {
          const outputDir = path.dirname(outPath);
          const baseName = path.basename(outPath, path.extname(outPath));
          const outPaths = await convertPdfToImages(file, outputDir, baseName, format, quality);
          for (const p of outPaths) console.log(`${file} (page) → ${p}`);
          totalConverted += outPaths.length;
        } else {
          await convertImage(file, outPath, format, quality);
          console.log(`${file} → ${outPath}`);
          totalConverted += 1;
        }
      }
      console.log(`Done. Converted ${totalConverted} image(s).`);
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

  if (!outputOption) {
    return path.join(dir, `${base}.${format}`);
  }
  if (outputIsDir) {
    return path.join(outputOption, `${base}.${format}`);
  }
  return outputOption;
}

program.parse();
