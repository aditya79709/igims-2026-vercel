const LOVABLE_ASSET_ORIGIN = "https://hug-of-code-92.lovable.app";

/**
 * Lovable asset manifests store paths that only resolve on the original
 * Lovable deployment. Preserve Vercel-bundled URLs and restore the source
 * origin only for those legacy manifest paths.
 */
export function resolveHostedAssetUrl(url: string) {
  return url.startsWith("/__l5e/assets-v1/") ? `${LOVABLE_ASSET_ORIGIN}${url}` : url;
}
