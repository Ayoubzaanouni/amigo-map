import * as Sharing from 'expo-sharing';

import { exportFileName, shareExportFile } from './export-file';

const mockFile = {
  uri: 'file:///cache/export.json',
  create: jest.fn(),
  write: jest.fn(),
  delete: jest.fn(),
};

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: jest.fn(() => mockFile),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

describe('export des données', () => {
  beforeEach(() => jest.clearAllMocks());

  it('nomme le fichier avec la date', () => {
    expect(exportFileName(new Date('2026-12-09T10:00:00Z'))).toBe('amigo-export-2026-12-09.json');
  });

  it('écrit le JSON, ouvre le partage puis supprime le fichier temporaire', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    await shareExportFile({ a: 1 });
    expect(mockFile.write).toHaveBeenCalledWith('{\n  "a": 1\n}');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      mockFile.uri,
      expect.objectContaining({ mimeType: 'application/json' }),
    );
    expect(mockFile.delete).toHaveBeenCalled();
  });

  it('supprime le fichier même si le partage échoue', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    jest.mocked(Sharing.shareAsync).mockRejectedValue(new Error('boom'));
    await expect(shareExportFile({})).rejects.toThrow('boom');
    expect(mockFile.delete).toHaveBeenCalled();
  });

  it('signale l’absence de partage', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(false);
    await expect(shareExportFile({})).rejects.toMatchObject({ code: 'unknown' });
  });
});
