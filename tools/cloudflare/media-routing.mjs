// Pages keep their public URL. Only the storage account may receive WAV writes.
export const account = 'c18e3de45336d2d7ed852c00202d6e14';
export const stable = 'https://universal-adv-large-media.crynetsystemscell.workers.dev';
export const origin = 'https://universal-adv-large-media.senamikoto.workers.dev';

export function publicMediaURL(configured, override = process.env.ADV_LARGE_MEDIA_URL) {
  if (configured !== stable || (override && override !== stable)) {
    throw Error('Unexpected ADV public media route. Use the stable compatibility URL in config/cloudflare/media-deployment.json.');
  }
  return stable;
}

// Parse before opening a lock, invoking Git, acquiring credentials or preparing uploads.
export function publicationMode(entry, args = process.argv.slice(2), env = process.env) {
  if (!['release','deploy'].includes(entry)) throw Error('Unknown publication entry');
  const allowed = entry === 'release' ? ['--sync-media'] : ['--sync-media-only', '--verify-only'];
  if (env.npm_config_media !== undefined || env.npm_config_media_only !== undefined ||
      args.length > 1 || (args.length && !allowed.includes(args[0]))) {
    throw Error('Unsupported or retired publication arguments. No deployment started. See docs/cloudflare-deployment.md. Allowed: no flags or ' + allowed.join(' or '));
  }
  return args[0] || 'pages';
}

export function checkDestination(env = process.env) {
  for (const id of [env.CLOUDFLARE_ACCOUNT_ID, env.CF_ACCOUNT_ID]) {
    if (id && id !== account) throw Error('Conflicting account for ADV media. Expected destination ending 2d6e14. No upload started.');
  }
  publicMediaURL(stable, env.ADV_LARGE_MEDIA_URL || '');
}
