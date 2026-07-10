const resize = require('./resize');
const transform = require('./transform');
const color = require('./color');
const composite = require('./composite');

/**
 * Validates all processing flags and normalizes them into an ops object.
 * Returns null when no processing was requested (so the CLI knows --format
 * is still required). Throws Error with a helpful message on invalid input.
 */
function buildOperations(options) {
  if (options.keepMetadata && options.stripMetadata) {
    throw new Error('--keep-metadata and --strip-metadata cannot be combined.');
  }

  const ops = {
    resize: resize.parse(options),
    transform: transform.parse(options),
    color: color.parse(options),
    watermark: composite.parse(options),
    keepMetadata: Boolean(options.keepMetadata),
  };

  // Smart crop needs a fixed target size and rides on the resize (fit: cover).
  if (ops.transform?.cropStrategy) {
    if (!ops.resize || !(ops.resize.width && ops.resize.height)) {
      throw new Error('--crop-strategy requires target dimensions: use --resize WxH or both --width and --height.');
    }
    ops.resize.fit = 'cover';
    ops.resize.position = ops.transform.cropStrategy;
  }

  const any = ops.resize || ops.transform || ops.color || ops.watermark || ops.keepMetadata || options.stripMetadata;
  return any ? ops : null;
}

/**
 * Chains the requested operations onto a sharp pipeline in a fixed order:
 * crop/extract → resize → rotate/flip → color → watermark.
 * (Format conversion and --optimize happen afterwards, in converter.js.)
 * Operations that weren't requested are not run.
 */
async function applyOperations(pipeline, ops) {
  if (!ops) return pipeline;
  if (ops.transform) pipeline = transform.applyCrop(pipeline, ops.transform);
  if (ops.resize) pipeline = await resize.apply(pipeline, ops.resize, ops.transform?.crop);
  if (ops.transform) pipeline = transform.applyOrientation(pipeline, ops.transform);
  if (ops.color) pipeline = color.apply(pipeline, ops.color);
  if (ops.watermark) pipeline = await composite.apply(pipeline, ops.watermark);
  if (ops.keepMetadata) pipeline = pipeline.keepMetadata();
  return pipeline;
}

module.exports = { buildOperations, applyOperations };
