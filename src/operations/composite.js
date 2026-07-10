const sharp = require('sharp');

const POSITION_TO_GRAVITY = {
  'top-left': 'northwest',
  'top-right': 'northeast',
  'bottom-left': 'southwest',
  'bottom-right': 'southeast',
  'center': 'centre',
};

/**
 * Parses --watermark, --watermark-position, --watermark-opacity.
 * Returns null when no watermark was requested.
 */
function parse(options) {
  if (options.watermark === undefined) {
    if (options.watermarkPosition !== undefined || options.watermarkOpacity !== undefined) {
      throw new Error('--watermark-position/--watermark-opacity require --watermark <path>.');
    }
    return null;
  }

  const position = options.watermarkPosition ?? 'bottom-right';
  const gravity = POSITION_TO_GRAVITY[position];
  if (!gravity) {
    throw new Error(`Invalid --watermark-position "${position}". Use one of: ${Object.keys(POSITION_TO_GRAVITY).join(', ')}.`);
  }

  let opacity = 50;
  if (options.watermarkOpacity !== undefined) {
    opacity = parseFloat(options.watermarkOpacity);
    if (!Number.isFinite(opacity) || opacity < 0 || opacity > 100) {
      throw new Error(`--watermark-opacity must be a number between 0 and 100, got "${options.watermarkOpacity}".`);
    }
  }

  return { path: options.watermark, gravity, opacity };
}

// The watermark is prepared once per run and reused across batch files.
let cachedBuffer = null;

/** Reads the watermark, applies opacity by scaling its alpha channel, caches the PNG buffer. */
async function prepareWatermark(ops) {
  if (!cachedBuffer) {
    let wm = sharp(ops.path).ensureAlpha();
    if (ops.opacity < 100) {
      // Multiply only the alpha channel: RGB pass through, alpha × opacity.
      wm = wm.linear([1, 1, 1, ops.opacity / 100], [0, 0, 0, 0]);
    }
    try {
      cachedBuffer = await wm.png().toBuffer();
    } catch (err) {
      throw new Error(`Could not read watermark "${ops.path}": ${err.message}`);
    }
  }
  return cachedBuffer;
}

async function apply(pipeline, ops) {
  const input = await prepareWatermark(ops);
  return pipeline.composite([{ input, gravity: ops.gravity }]);
}

module.exports = { parse, apply, POSITION_TO_GRAVITY };
