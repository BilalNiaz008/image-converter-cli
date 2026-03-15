const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;
const { PDFDocument } = require('pdf-lib');
const heicConvert = require('heic-convert');
const { Jimp } = require('jimp');

const SUPPORTED_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'tiff', 'avif', 'pdf', 'bmp'];

function getSupportedFormats() {
  return SUPPORTED_FORMATS;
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

async function convertImage(inputPath, outputPath, format, quality = 90) {
  const ext = path.extname(outputPath).toLowerCase().replace('.', '');
  const normalizedFormat = ext === 'jpg' ? 'jpeg' : ext;

  if (!SUPPORTED_FORMATS.includes(normalizedFormat)) {
    throw new Error(`Unsupported output format: ${format}`);
  }

  if (normalizedFormat === 'pdf') {
    await convertImageToPdf(inputPath, outputPath);
    return;
  }

  if (normalizedFormat === 'bmp') {
    const pipeline = await getSharpInput(inputPath);
    const pngBuffer = await pipeline.png().toBuffer();
    const image = await Jimp.read(pngBuffer);
    await image.write(outputPath);
    return;
  }

  let pipeline = await getSharpInput(inputPath);

  const options = {};
  if (['jpeg', 'jpg', 'webp', 'avif', 'tiff'].includes(normalizedFormat)) {
    options.quality = quality;
  }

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

async function convertImageToPdf(inputPath, outputPath) {
  const image = await getSharpInput(inputPath);
  const metadata = await image.metadata();
  const width = metadata.width || 612;
  const height = metadata.height || 792;
  const pngBuffer = await image.png().toBuffer();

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
async function convertPdfToImages(pdfPath, outputDir, baseName, format, quality = 90) {
  const { pdf } = await import('pdf-to-img');
  const normalizedFormat = format === 'jpg' ? 'jpeg' : format;
  const ext = normalizedFormat === 'jpeg' ? 'jpg' : normalizedFormat;
  const outPaths = [];
  let pageNum = 1;
  const document = await pdf(pdfPath, { scale: 2 });
  for await (const pageBuffer of document) {
    const outPath = path.join(outputDir, `${baseName}-${pageNum}.${ext}`);
    if (normalizedFormat === 'png') {
      await fs.writeFile(outPath, pageBuffer);
    } else {
      const options = ['jpeg', 'webp', 'avif', 'tiff'].includes(normalizedFormat) ? { quality } : {};
      let pipeline = sharp(pageBuffer);
      if (normalizedFormat === 'jpeg') pipeline = pipeline.jpeg(options);
      else if (normalizedFormat === 'webp') pipeline = pipeline.webp(options);
      else if (normalizedFormat === 'avif') pipeline = pipeline.avif(options);
      else if (normalizedFormat === 'tiff') pipeline = pipeline.tiff(options);
      else if (normalizedFormat === 'gif') pipeline = pipeline.gif();
      else if (normalizedFormat === 'bmp') {
        const image = await Jimp.read(pageBuffer);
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
