/**
 * Parses --grayscale, --gamma, --negate, --normalize, --sharpen, --blur, --tint.
 * Returns null when no color adjustment was requested.
 */
function parse(options) {
  const ops = {};

  if (options.grayscale) ops.grayscale = true;

  if (options.gamma !== undefined) {
    const g = parseFloat(options.gamma);
    if (!Number.isFinite(g) || g < 1.0 || g > 3.0) {
      throw new Error(`--gamma must be a number between 1.0 and 3.0, got "${options.gamma}".`);
    }
    ops.gamma = g;
  }

  if (options.negate) ops.negate = true;
  if (options.normalize) ops.normalize = true;
  if (options.sharpen) ops.sharpen = true;

  if (options.blur !== undefined) {
    const sigma = parseFloat(options.blur);
    if (!Number.isFinite(sigma) || sigma < 0.3 || sigma > 1000) {
      throw new Error(`--blur sigma must be a number between 0.3 and 1000, got "${options.blur}".`);
    }
    ops.blur = sigma;
  }

  if (options.tint !== undefined) {
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(options.tint)) {
      throw new Error(`--tint must be a hex color like "#FF0000", got "${options.tint}".`);
    }
    ops.tint = options.tint;
  }

  return Object.keys(ops).length > 0 ? ops : null;
}

function apply(pipeline, ops) {
  if (ops.grayscale) pipeline = pipeline.grayscale();
  if (ops.gamma !== undefined) pipeline = pipeline.gamma(ops.gamma);
  if (ops.negate) pipeline = pipeline.negate();
  if (ops.normalize) pipeline = pipeline.normalize();
  if (ops.sharpen) pipeline = pipeline.sharpen();
  if (ops.blur !== undefined) pipeline = pipeline.blur(ops.blur);
  if (ops.tint) pipeline = pipeline.tint(ops.tint);
  return pipeline;
}

module.exports = { parse, apply };
