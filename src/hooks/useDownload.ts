import { useState, useCallback } from 'react';
import JSZip from 'jszip';
import { generateStreamDeckProfile, type TilePosition } from '../services/streamDeckProfile';
import { generateZipFolderName, generateProfileFileName } from '../utils/filename';
import type { SplitResult } from '../services/ffmpeg';
import type { Preset } from '../constants/presets';

/** Revoke blob URLs of tiles that `prepare` replaced (the originals stay owned by the caller). */
function revokeReplaced(original: SplitResult[], prepared: SplitResult[]) {
  prepared.forEach((r, i) => {
    if (r.url !== original[i]?.url) URL.revokeObjectURL(r.url);
  });
}

export function useDownload() {
  const [zipping, setZipping] = useState(false);
  const [zippingProfile, setZippingProfile] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const downloadZip = useCallback(async (
    results: SplitResult[],
    file: File,
    cutoffMode: boolean,
    prepare?: (results: SplitResult[]) => Promise<SplitResult[]>,
  ) => {
    if (results.length === 0) return;
    setZipping(true);
    setDownloadError(null);
    try {
      const zip = new JSZip();
      const folderName = generateZipFolderName(file.name, cutoffMode, Date.now());
      const finalResults = prepare ? await prepare(results) : results;
      for (const r of finalResults) {
        zip.file(`${folderName}/${r.filename}`, r.blob);
      }
      revokeReplaced(results, finalResults);
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${folderName}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Failed to create zip');
    } finally {
      setZipping(false);
    }
  }, []);

  const downloadProfile = useCallback(async (
    results: SplitResult[],
    file: File,
    preset: Preset,
    entryPos: TilePosition,
    labels?: Record<string, string>,
    prepare?: (results: SplitResult[]) => Promise<SplitResult[]>,
  ) => {
    if (results.length === 0) return;
    setZippingProfile(true);
    setDownloadError(null);
    try {
      const baseName = file.name.replace(/\.gif$/i, '');
      const timestamp = Math.floor(Date.now() / 1000);
      const profileFileName = generateProfileFileName(file.name, preset.label, timestamp);
      const finalResults = prepare ? await prepare(results) : results;
      let blob: Blob;
      try {
        blob = await generateStreamDeckProfile(finalResults, baseName, preset.model, entryPos, labels);
      } finally {
        revokeReplaced(results, finalResults);
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = profileFileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Failed to create profile');
    } finally {
      setZippingProfile(false);
    }
  }, []);

  return { zipping, zippingProfile, downloadError, downloadZip, downloadProfile };
}
