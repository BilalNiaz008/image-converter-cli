const FIT_MODES = ['cover', 'contain', 'fill', 'inside', 'outside'];

/**
 * Parses --width, --height, --resize, --fit, --no-enlarge.
 * Returns null when no resize was requested.
 */
function parse(options) {
  const ops = {};

  if (options.width !== undefined) ops.width = parsePositive('--width', options.width);
  if (options.height !== undefined) ops.height = parsePositive('--height', options.height);

  if (options.resize !== undefined) {
    if (ops.width || ops.height) {
      throw new Error('--resize cannot be combined with --width/--height. Use one or the other.');
    }
    const pctMatch = /^(\d+(?:\.\d+)?)%$/.exec(options.resize);
    const dimMatch = /^(\d+)x(\d+)$/i.exec(options.resize);
    if (pctMatch) {
      ops.percent = parseFloat(pctMatch[1]);
      if (ops.percent <= 0) throw new Error('--resize percentage must be greater than 0.');
    } else if (dimMatch) {
      ops.width = parsePositive('--resize width', dimMatch[1]);
      ops.height = parsePositive('--resize height', dimMatch[2]);
    } else {
      throw new Error(`Invalid --resize value "${options.resize}". Use WxH (e.g. 800x600) or a percentage (e.g. 50%).`);
    }
  }

  const hasDims = ops.width || ops.height || ops.percent;

  if (options.fit !== undefined) {
    if (!FIT_MODES.includes(options.fit)) {
      throw new Error(`Invalid --fit "${options.fit}". Use one of: ${FIT_MODES.join(', ')}.`);
    }
    if (!hasDims) throw new Error('--fit requires a resize option (--resize or --width/--height).');
    ops.fit = options.fit;
  }

  if (options.enlarge === false) {
    if (!hasDims) throw new Error('--no-enlarge requires a resize option (--resize or --width/--height).');
    ops.withoutEnlargement = true;
  }

  return hasDims ? ops : null;
}

/**
 * Applies the resize. Async because percentage resizing reads the input
 * dimensions. cropDims (optional {width,height}) is the post-crop size to
 * resolve percentages against when --crop is also used.
 * Sharp resizes with Lanczos3 resampling by default (quality preserved).
 */
async function apply(pipeline, ops, cropDims) {
  let { width, height } = ops;
  if (ops.percent) {
    const base = cropDims || (await pipeline.metadata());
    if (!base.width || !base.height) throw new Error('Could not read input dimensions for percentage resize.');
    width = Math.max(1, Math.round((base.width * ops.percent) / 100));
    height = Math.max(1, Math.round((base.height * ops.percent) / 100));
  }
  return pipeline.resize({
    width,
    height,
    fit: ops.fit || 'inside',
    position: ops.position, // set by --crop-strategy (attention/entropy)
    withoutEnlargement: Boolean(ops.withoutEnlargement),
  });
}

function parsePositive(name, value) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0 || String(n) !== String(value).trim()) {
    throw new Error(`${name} must be a positive integer, got "${value}".`);
  }
  return n;
}

module.exports = { parse, apply, FIT_MODES };
