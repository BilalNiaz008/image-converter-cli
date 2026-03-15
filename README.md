# Image Converter CLI

A Node.js CLI that converts images between formats (JPG, PNG, WebP, GIF, TIFF, AVIF, PDF, BMP, and more). Supports a single file or a whole folder of images.

## Setup

```bash
cd image-converter-cli
npm install
```

## Usage

```bash
node src/cli.js <input> -f <format> [options]
```

Or use the bin name if you link it globally (`npm link`):

```bash
imgconvert <input> -f <format> [options]
```

### Arguments

- **input** – Path to an image file or a folder containing images.

### Options

| Option | Short | Description |
|--------|--------|-------------|
| `--format` | `-f` | Output format: `jpg`, `jpeg`, `png`, `webp`, `gif`, `tiff`, `avif`, `pdf`, `bmp` (required) |
| `--output` | `-o` | Output file or folder (default: same location as input with new extension) |
| `--quality` | `-q` | Quality for lossy formats, 1–100 (default: 90) |
| `--recursive` | `-r` | When input is a folder, process subfolders too |

### Examples

**Single image – JPG to PNG (default output path):**
```bash
node src/cli.js photo.jpg -f png
# Creates photo.png in the same folder
```

**Single image – custom output path:**
```bash
node src/cli.js C:\pics\photo.jpg -f webp -o C:\pics\photo.webp
```

**Folder – convert all images to one format (mixed JPG, PNG, WebP, HEIC, PDF, etc.):**
```bash
imgconvert ./my-images -f jpg -o ./converted
# Every supported file in my-images (any format) becomes .jpg in ./converted
```

**Folder – convert all to PNG in same folder:**
```bash
node src/cli.js ./my-images -f png
# Each image gets a .png in the same folder
```

**Folder – write all outputs to another folder:**
```bash
node src/cli.js ./my-images -f webp -o ./converted
```

**Folder – include subfolders:**
```bash
node src/cli.js ./my-images -f png -r
```

**Set quality for JPG/WebP:**
```bash
node src/cli.js photo.png -f jpg -q 85 -o photo.jpg
```

**Image to PDF (one page per image):**
```bash
node src/cli.js photo.png -f pdf -o document.pdf
node src/cli.js ./screenshots -f pdf -o ./pdfs
```

**HEIC/HEIF to JPG, BMP output:**
```bash
node src/cli.js photo.heic -f jpg -o photo.jpg
node src/cli.js image.png -f bmp -o image.bmp
```

**PDF to images (one PNG per page):**
```bash
imgconvert report.pdf -f png
# Creates report-1.png, report-2.png, ... in the same folder
imgconvert C:\Users\bilal\Downloads\my-images -f png -o C:\output
# Converts every PDF (and image) in my-images; each PDF becomes page-1.png, page-2.png, ...
```

## Supported formats

- **Input:** JPG, JPEG, PNG, WebP, GIF, TIFF, AVIF, BMP, SVG, ICO, HEIC, HEIF, RAW (CR2, NEF, ARW, DNG), PSD, **PDF**  
- **Output:** JPG, JPEG, PNG, WebP, GIF, TIFF, AVIF, PDF, BMP  

PDF as input uses `pdf-to-img` (one image per page; output files are named `basename-1.png`, `basename-2.png`, etc.). Support for RAW and PSD depends on your Sharp/libvips build; SVG is input-only. HEIC/HEIF use `heic-convert`.

## Tech

- **Node.js** – runtime  
- **Commander.js** – CLI parsing  
- **Sharp** – image conversion (raster + SVG input)  
- **pdf-lib** – image-to-PDF  
- **pdf-to-img** – PDF to images (one per page)  
- **heic-convert** – HEIC/HEIF input  
- **jimp** – BMP output  
