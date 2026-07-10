const CROP_STRATEGIES = ['attention', 'entropy'];

/**
 * Parses --crop, --crop-strategy, --trim, --rotate, --flip, --flop.
 * Returns null when no transform was requested.
 */
function parse(options) {
  const ops = {};

  if (options.crop !== undefined) {
    const m = /^(\d+)x(\d+)\+(\d+)\+(\d+)$/i.exec(options.crop);
    if (!m) {
      throw new Error(`Invalid --crop value "${options.crop}". Use WxH+X+Y (e.g. 300x300+50+50).`);
    }
    ops.crop = { width: parseInt(m[1], 10), height: parseInt(m[2], 10), left: parseInt(m[3], 10), top: parseInt(m[4], 10) };
    if (ops.crop.width <= 0 || ops.crop.height <= 0) throw new Error('--crop width and height must be positive.');
  }

  if (options.cropStrategy !== undefined) {
    if (!CROP_STRATEGIES.includes(options.cropStrategy)) {
      throw new Error(`Invalid --crop-strategy "${options.cropStrategy}". Use one of: ${CROP_STRATEGIES.join(', ')}.`);
    }
    if (ops.crop) throw new Error('--crop-strategy cannot be combined with --crop. Use one or the other.');
    ops.cropStrategy = options.cropStrategy;
  }

  if (options.trim) ops.trim = true;

  if (options.rotate !== undefined) {
    const deg = parseFloat(options.rotate);
    if (!Number.isFinite(deg)) throw new Error(`--rotate must be a number of degrees, got "${options.rotate}".`);
    ops.rotate = deg;
  }

  if (options.flip) ops.flip = true;
  if (options.flop) ops.flop = true;

  return Object.keys(ops).length > 0 ? ops : null;
}

/** Crop stage: trim, then region extraction. Runs before resize. */
function applyCrop(pipeline, ops) {
  if (ops.trim) pipeline = pipeline.trim();
  if (ops.crop) pipeline = pipeline.extract(ops.crop);
  return pipeline;
}

/** Orientation stage: rotate, then flip/flop. Runs after resize. */
function applyOrientation(pipeline, ops) {
  if (ops.rotate !== undefined && ops.rotate !== 0) {
    // Transparent background where the format supports alpha; JPEG flattens it.
    pipeline = pipeline.rotate(ops.rotate, { background: { r: 255, g: 255, b: 255, alpha: 0 } });
  }
  if (ops.flip) pipeline = pipeline.flip();
  if (ops.flop) pipeline = pipeline.flop();
  return pipeline;
}

module.exports = { parse, applyCrop, applyOrientation, CROP_STRATEGIES };
