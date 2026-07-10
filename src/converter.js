const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;
const { PDFDocument } = require('pdf-lib');
const heicConvert = require('heic-convert');
const { Jimp } = require('jimp');
const { applyOperations } = require('./operations');

const SUPPORTED_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'tiff', 'avif', 'pdf', 'bmp'];

function getSupportedFormats() {
  return SUPPORTED_FORMATS;
}

/**
 * Sharp encoder options per format. With optimize, uses settings tuned for
 * maximum size reduction without visible quality loss (web assets).
 * quality may be null, meaning "no explicit -q": normal mode uses 90,
 * optimize mode uses a per-format default (jpeg/webp/png 80, avif 60).
 */
function getFormatOptions(normalizedFormat, quality, optimize) {
  const q = quality ?? (optimize ? (normalizedFormat === 'avif' ? 60 : 80) : 90);

  if (optimize) {
    switch (normalizedFormat) {
      case 'jpeg':
        return { quality: q, mozjpeg: true };
      case 'png':
        return { compressionLevel: 9, effort: 10, palette: true, quality: q };
      case 'webp':
        return { quality: q, effort: 6 };
      case 'avif':
        return { quality: q, effort: 6 };
      case 'gif':
        return { effort: 10 };
      case 'tiff':
        return { quality: q };
      default:
        return {};
    }
  }

  return ['jpeg', 'webp', 'avif', 'tiff'].includes(normalizedFormat) ? { quality: q } : {};
}

/** Returns a Sharp instance from path; decodes HEIC/HEIF to PNG buffer first. */
async function getSharpInput(inputPath) {
  const ext = path.extname(inputPath).toLowerCase();
  if (['.heic', '.heif'].includes(ext)) {
    const inputBuffer = await fs.readFile(inputPath);
    const outputBuffer = await heicConvert({ buffer: inputBuffer, format: 'PNG' });
    return sharp(outputBuffer);
  }
  return sharp(inputPath);
}

async function convertImage(inputPath, outputPath, format, quality = 90, optimize = false, ops = null) {
  const ext = path.extname(outputPath).toLowerCase().replace('.', '');
  const normalizedFormat = ext === 'jpg' ? 'jpeg' : ext;

  if (!SUPPORTED_FORMATS.includes(normalizedFormat)) {
    throw new Error(`Unsupported output format: ${format}`);
  }

  if (normalizedFormat === 'pdf') {
    await convertImageToPdf(inputPath, outputPath, ops);
    return;
  }

  if (normalizedFormat === 'bmp') {
    let pipeline = await getSharpInput(inputPath);
    pipeline = await applyOperations(pipeline, ops);
    const pngBuffer = await pipeline.png().toBuffer();
    const image = await Jimp.read(pngBuffer);
    await image.write(outputPath);
    return;
  }

  let pipeline = await getSharpInput(inputPath);
  pipeline = await applyOperations(pipeline, ops);

  const options = getFormatOptions(normalizedFormat, quality, optimize);

  switch (normalizedFormat) {
    case 'jpeg':
    case 'jpg':
      pipeline = pipeline.jpeg(options);
      break;
    case 'png':
      pipeline = pipeline.png(options);
      break;
    case 'webp':
      pipeline = pipeline.webp(options);
      break;
    case 'gif':
      pipeline = pipeline.gif(options);
      break;
    case 'tiff':
      pipeline = pipeline.tiff(options);
      break;
    case 'avif':
      pipeline = pipeline.avif(options);
      break;
    default:
      throw new Error(`Unsupported format: ${normalizedFormat}`);
  }

  await pipeline.toFile(outputPath);
}

async function convertImageToPdf(inputPath, outputPath, ops = null) {
  let image = await getSharpInput(inputPath);
  image = await applyOperations(image, ops);
  // Read the size from the rendered output, since ops may have changed it.
  const { data: pngBuffer, info } = await image.png().toBuffer({ resolveWithObject: true });
  const width = info.width || 612;
  const height = info.height || 792;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([width, height]);
  const embedded = await pdfDoc.embedPng(pngBuffer);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width,
    height,
  });

  const pdfBytes = await pdfDoc.save();
  await fs.writeFile(outputPath, pdfBytes);
}

/**
 * Convert a PDF to one image per page. Returns array of output file paths.
 * Uses pdf-to-img (PNG); if format is not png, converts with Sharp.
 */
async function convertPdfToImages(pdfPath, outputDir, baseName, format, quality = 90, optimize = false, ops = null) {
  const { pdf } = await import('pdf-to-img');
  const normalizedFormat = format === 'jpg' ? 'jpeg' : format;
  const ext = normalizedFormat === 'jpeg' ? 'jpg' : normalizedFormat;
  const outPaths = [];
  let pageNum = 1;
  const document = await pdf(pdfPath, { scale: 2 });
  for await (const pageBuffer of document) {
    const outPath = path.join(outputDir, `${baseName}-${pageNum}.${ext}`);
    if (normalizedFormat === 'png' && !optimize && !ops) {
      await fs.writeFile(outPath, pageBuffer);
    } else {
      const options = getFormatOptions(normalizedFormat, quality, optimize);
      let pipeline = sharp(pageBuffer);
      pipeline = await applyOperations(pipeline, ops);
      if (normalizedFormat === 'jpeg') pipeline = pipeline.jpeg(options);
      else if (normalizedFormat === 'png') pipeline = pipeline.png(options);
      else if (normalizedFormat === 'webp') pipeline = pipeline.webp(options);
      else if (normalizedFormat === 'avif') pipeline = pipeline.avif(options);
      else if (normalizedFormat === 'tiff') pipeline = pipeline.tiff(options);
      else if (normalizedFormat === 'gif') pipeline = pipeline.gif(options);
      else if (normalizedFormat === 'bmp') {
        const bmpSource = ops ? await pipeline.png().toBuffer() : pageBuffer;
        const image = await Jimp.read(bmpSource);
        await image.write(outPath);
        outPaths.push(outPath);
        pageNum++;
        continue;
      } else {
        await fs.writeFile(outPath, pageBuffer);
        outPaths.push(outPath);
        pageNum++;
        continue;
      }
      await pipeline.toFile(outPath);
    }
    outPaths.push(outPath);
    pageNum++;
  }
  return outPaths;
}

function isPdfPath(filePath) {
  return path.extname(filePath).toLowerCase() === '.pdf';
}

module.exports = { convertImage, getSupportedFormats, convertPdfToImages, isPdfPath };
