export type AppVariant = 'development' | 'production';

export interface AvailableUpdate {
  version: string;
  downloadUrl: string;
  releaseUrl: string;
  publishedAt: string;
  sizeMb: number | null;
}

/** Sous-ensemble de la réponse de l'API GitHub « latest release ». */
export interface GithubRelease {
  tag_name: string;
  html_url: string;
  published_at: string;
  draft?: boolean;
  prerelease?: boolean;
  assets: { name: string; browser_download_url: string; size: number }[];
}
