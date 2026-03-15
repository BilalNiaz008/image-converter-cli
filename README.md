# Image Converter CLI

A Node.js CLI that converts images between formats (JPG, PNG, WebP, GIF, TIFF, AVIF, PDF). Supports a single file or a whole folder of images.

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
| `--format` | `-f` | Output format: `jpg`, `jpeg`, `png`, `webp`, `gif`, `tiff`, `avif`, `pdf` (required) |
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

**Folder – convert all images to PNG:**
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

## Supported formats

- **Input:** JPG, JPEG, PNG, WebP, GIF, TIFF, AVIF  
- **Output:** JPG, JPEG, PNG, WebP, GIF, TIFF, AVIF, PDF  

## Tech

- **Node.js** – runtime  
- **Commander.js** – CLI parsing  
- **Sharp** – image conversion  
- **pdf-lib** – image-to-PDF (one page per image)  

No Express; this is a CLI-only tool.
