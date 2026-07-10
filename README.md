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
| `--format` | `-f` | Output format: `jpg`, `jpeg`, `png`, `webp`, `gif`, `tiff`, `avif`, `pdf`, `bmp` (required, unless `--optimize` or a processing flag is used) |
| `--output` | `-o` | Output file or folder (default: same location as input with new extension) |
| `--quality` | `-q` | Quality for lossy formats, 1–100 (default: 90, or per-format defaults with `--optimize`) |
| `--recursive` | `-r` | When input is a folder, process subfolders too |
| `--optimize` | `-O` | Reduce file size without visible quality loss (web-optimized encoder settings) |

### Image processing options

All processing flags compose freely with each other, with `-f`/`-O`, and with batch/recursive mode. When any processing flag is used, `--format` becomes optional (the file keeps its own format), and outputs that would overwrite the input get a `.min` suffix.

Fixed processing order: **crop/extract → resize → rotate/flip → color adjustments → watermark → format conversion → optimization**. Only the operations you request are run.

| Option | Description |
|--------|-------------|
| `--width <n>` | Resize to width in pixels, aspect ratio kept |
| `--height <n>` | Resize to height in pixels, aspect ratio kept |
| `--resize <WxH \| N%>` | Resize to dimensions (`800x600`) or by percentage (`50%`) |
| `--fit <mode>` | How the image fits target dimensions: `cover`, `contain`, `fill`, `inside`, `outside` (default: `inside`; use `cover` or `fill` for exact WxH) |
| `--no-enlarge` | Never upscale images smaller than the target size |
| `--rotate <degrees>` | Rotate by 90, 180, 270, or any arbitrary angle (new corners are transparent, or white for JPEG) |
| `--flip` | Flip vertically |
| `--flop` | Flop horizontally (mirror) |
| `--crop <WxH+X+Y>` | Extract a region, e.g. `300x300+50+50` = 300×300 starting at (50, 50) |
| `--crop-strategy <s>` | Smart crop toward `attention` (busiest region) or `entropy`; requires target dimensions (`--resize WxH` or `--width` + `--height`) |
| `--trim` | Auto-trim boring borders/whitespace from the edges |
| `--watermark <path>` | Overlay an image as a watermark |
| `--watermark-position <p>` | `top-left`, `top-right`, `bottom-left`, `bottom-right`, `center` (default: `bottom-right`) |
| `--watermark-opacity <n>` | Watermark opacity 0–100 (default: 50) |
| `--grayscale` | Convert to grayscale |
| `--gamma <v>` | Gamma correction, 1.0–3.0 (e.g. `2.2`) |
| `--negate` | Produce a negative of the image |
| `--normalize` | Enhance contrast by stretching luminance |
| `--sharpen` | Apply mild sharpening |
| `--blur <sigma>` | Gaussian blur, sigma 0.3–1000 (e.g. `5`) |
| `--tint <hex>` | Tint with a color, e.g. `"#FF0000"` |
| `--keep-metadata` | Preserve EXIF, ICC profile and other metadata |
| `--strip-metadata` | Remove all metadata — this is the default behavior |

Resizing uses sharp's default **Lanczos3** resampling, so quality is not sacrificed for speed.

```bash
imgconvert photo.jpg --width 800                      # resize, keep format → photo.min.jpg
imgconvert photo.jpg --resize 400x400 --fit cover      # exact 400×400 center crop
imgconvert photo.jpg --resize 50%                      # half size
imgconvert photo.jpg --crop 300x300+50+50              # extract a region
imgconvert hero.jpg --crop-strategy attention --resize 1200x600   # smart crop
imgconvert photo.jpg --watermark logo.png --watermark-position bottom-right --watermark-opacity 40
imgconvert photo.jpg --grayscale --normalize --sharpen
imgconvert ./photos -r --width 1600 -f webp -O         # batch: resize + convert + optimize
imgconvert photo.jpg -f webp --width 800 --rotate 90 --grayscale -O   # everything composes
```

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

**Optimize for the web (smaller files, same visible quality):**
```bash
imgconvert photo.jpg -O
# Creates photo.min.jpg next to the original (same format, much smaller)
imgconvert ./assets -O -r
# Optimizes every image in the tree; same-format outputs get a .min suffix
imgconvert photo.png -f webp -O
# Convert AND squeeze in one step
```

With `--optimize`, `--format` is optional — each file keeps its own format. Under the hood it enables mozjpeg for JPG, palette quantization + max compression for PNG, and high-effort encoding for WebP/AVIF/GIF. If you don't pass `-q`, tuned per-format defaults are used (JPG/WebP/PNG 80, AVIF 60). When the output would overwrite the input (same folder, same format), a `.min` suffix is added; the original is never touched. BMP is uncompressed, so `-O` has no effect on BMP output. Files whose format can't be written (SVG, ICO, HEIC, RAW, PSD, PDF) are skipped in folder mode unless you pass `--format`.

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

## Performance

This tool is powered by **Sharp**, which uses **libvips** under the hood — typically **4×–5× faster** than ImageMagick or GraphicsMagick for image resizing. Resizing uses **Lanczos3** resampling by default, preserving quality rather than trading it for speed. Color spaces, embedded ICC profiles and alpha transparency are handled correctly throughout all operations. Metadata (EXIF, ICC, XMP) is stripped by default for smaller files — pass `--keep-metadata` to preserve it.

## Tech

- **Node.js** – runtime  
- **Commander.js** – CLI parsing  
- **Sharp** – image conversion (raster + SVG input)  
- **pdf-lib** – image-to-PDF  
- **pdf-to-img** – PDF to images (one per page)  
- **heic-convert** – HEIC/HEIF input  
- **jimp** – BMP output  
