import { contextBridge, ipcRenderer } from 'electron';

/**
 * Expose a safe API to the renderer via contextBridge.
 * All IPC calls are wrapped here so renderer never needs nodeIntegration.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),

  // Player
  player: {
    play: (url: string, meta: object) => ipcRenderer.invoke('player:play', url, meta),
    pause: () => ipcRenderer.invoke('player:pause'),
    resume: () => ipcRenderer.invoke('player:resume'),
    stop: () => ipcRenderer.invoke('player:stop'),
    seek: (seconds: number) => ipcRenderer.invoke('player:seek', seconds),
    setVolume: (vol: number) => ipcRenderer.invoke('player:setVolume', vol),
    setSpeed: (speed: number) => ipcRenderer.invoke('player:setSpeed', speed),
    setNormalization: (enabled: boolean) => ipcRenderer.invoke('player:setNormalization', enabled),
    setEqualizer: (gains: number[]) => ipcRenderer.invoke('player:setEqualizer', gains),
    downloadTrack: (track: object) => ipcRenderer.invoke('player:downloadTrack', track),
    getStatus: () => ipcRenderer.invoke('player:getStatus'),
    onProgress: (cb: (info: object) => void) => {
      const handler = (_e: any, info: any) => cb(info);
      ipcRenderer.on('player:progress', handler);
      return () => ipcRenderer.removeListener('player:progress', handler);
    },
    onEnded: (cb: () => void) => {
      const handler = () => cb();
      ipcRenderer.on('player:ended', handler);
      return () => ipcRenderer.removeListener('player:ended', handler);
    },
  },

  // YouTube Music Live
  ytmusic: {
    search: (query: string) => ipcRenderer.invoke('ytmusic:search', query),
    searchCollections: (query: string, kind: 'album' | 'artist' | 'playlist') =>
      ipcRenderer.invoke('ytmusic:searchCollections', query, kind),
    getStreamUrl: (videoId: string) => ipcRenderer.invoke('ytmusic:getStreamUrl', videoId),
    getHome: () => ipcRenderer.invoke('ytmusic:getHome'),
    getHomeFeed: (moodParams = '', forceRefresh = false) =>
      ipcRenderer.invoke('ytmusic:getHomeFeed', moodParams, forceRefresh),
    getCategory: (category: string, forceRefresh = false) =>
      ipcRenderer.invoke('ytmusic:getCategory', category, forceRefresh),
    getArtist: (artistId: string) => ipcRenderer.invoke('ytmusic:getArtist', artistId),
    getAlbum: (albumId: string) => ipcRenderer.invoke('ytmusic:getAlbum', albumId),
    getPlaylist: (playlistId: string) => ipcRenderer.invoke('ytmusic:getPlaylist', playlistId),
    getSuggested: (videoId: string) => ipcRenderer.invoke('ytmusic:getSuggested', videoId),
    getAccountStatus: () => ipcRenderer.invoke('ytmusic:getAccountStatus'),
    getLibraryPlaylists: () => ipcRenderer.invoke('ytmusic:getLibraryPlaylists'),
    login: () => ipcRenderer.invoke('ytmusic:login'),
    logout: () => ipcRenderer.invoke('ytmusic:logout'),
  },

  // Spotify Integration (matching ArchiveTune SpotifyCore)
  spotify: {
    getStatus: () => ipcRenderer.invoke('spotify:getStatus'),
    login: () => ipcRenderer.invoke('spotify:login'),
    connectManual: (spDc: string) => ipcRenderer.invoke('spotify:connectManual', spDc),
    disconnect: () => ipcRenderer.invoke('spotify:disconnect'),
    getLikedSongs: (limit?: number, offset?: number) => ipcRenderer.invoke('spotify:getLikedSongs', limit, offset),
    getPlaylists: (limit?: number) => ipcRenderer.invoke('spotify:getPlaylists', limit),
    getPlaylistTracks: (playlistId: string) => ipcRenderer.invoke('spotify:getPlaylistTracks', playlistId),
    resolveTrack: (track: { title: string; artist: string }) => ipcRenderer.invoke('spotify:resolveTrack', track),
  },

  // Local Library
  library: {
    scan: (dirPath: string) => ipcRenderer.invoke('library:scan', dirPath),
    addDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
    addFiles: () => ipcRenderer.invoke('dialog:openFiles'),
    getMetadata: (filePath: string) => ipcRenderer.invoke('library:getMetadata', filePath),
  },

  // Lyrics
  lyrics: {
    get: (title: string, artist: string, duration: number, videoId?: string) =>
      ipcRenderer.invoke('lyrics:get', title, artist, duration, videoId),
  },

  // Scrobbling (Last.fm & ListenBrainz)
  scrobble: {
    configure: (apiKey: string, apiSecret: string, sessionKey: string) =>
      ipcRenderer.invoke('scrobble:configure', apiKey, apiSecret, sessionKey),
    configureListenBrainz: (token: string) =>
      ipcRenderer.invoke('scrobble:configureListenBrainz', token),
    updateNowPlaying: (track: object) => ipcRenderer.invoke('scrobble:nowPlaying', track),
    scrobble: (track: object) => ipcRenderer.invoke('scrobble:scrobble', track),
  },

  // SponsorBlock
  sponsorblock: {
    getSegments: (videoId: string) => ipcRenderer.invoke('sponsorblock:getSegments', videoId),
  },

  // Discord Rich Presence
  discord: {
    setActivity: (track: object | null) => ipcRenderer.invoke('discord:setActivity', track),
  },

  // Persistent Favorites, Playlists & Listening Stats
  storage: {
    getState: () => ipcRenderer.invoke('storage:getState'),
    toggleFavorite: (track: object) => ipcRenderer.invoke('storage:toggleFavorite', track),
    createPlaylist: (name: string) => ipcRenderer.invoke('storage:createPlaylist', name),
    deletePlaylist: (playlistId: string) => ipcRenderer.invoke('storage:deletePlaylist', playlistId),
    addTrackToPlaylist: (playlistId: string, track: object) =>
      ipcRenderer.invoke('storage:addTrackToPlaylist', playlistId, track),
    removeTrackFromPlaylist: (playlistId: string, trackId: string) =>
      ipcRenderer.invoke('storage:removeTrackFromPlaylist', playlistId, trackId),
    recordPlay: (track: object) => ipcRenderer.invoke('storage:recordPlay', track),
    savePreferences: (partial: object) => ipcRenderer.invoke('storage:savePreferences', partial),
    saveDirectories: (dirs: string[]) => ipcRenderer.invoke('storage:saveDirectories', dirs),
    exportM3U: (playlistId: string) => ipcRenderer.invoke('storage:exportM3U', playlistId),
    importM3U: () => ipcRenderer.invoke('storage:importM3U'),
    exportBackup: () => ipcRenderer.invoke('storage:exportBackup'),
    importBackup: () => ipcRenderer.invoke('storage:importBackup'),
  },

  // AI Lyrics Translation
  ai: {
    getConfig: () => ipcRenderer.invoke('ai:getConfig'),
    configure: (input: { provider: string; apiKey?: string; model?: string; targetLanguage?: string }) =>
      ipcRenderer.invoke('ai:configure', input),
    translateLyrics: (lines: string[], targetLanguage?: string) =>
      ipcRenderer.invoke('ai:translateLyrics', lines, targetLanguage),
  },

  // Together Mode
  together: {
    startHost: (port?: number) => ipcRenderer.invoke('together:startHost', port),
    stopHost: () => ipcRenderer.invoke('together:stopHost'),
    broadcast: (state: object) => ipcRenderer.invoke('together:broadcast', state),
    getHostStatus: () => ipcRenderer.invoke('together:getHostStatus'),
  },

  // Podcasts & RSS
  podcasts: {
    search: (query: string) => ipcRenderer.invoke('podcasts:search', query),
    getFeed: (feedUrl: string) => ipcRenderer.invoke('podcasts:getFeed', feedUrl),
    listSubscriptions: () => ipcRenderer.invoke('podcasts:listSubscriptions'),
    subscribe: (show: object) => ipcRenderer.invoke('podcasts:subscribe', show),
    unsubscribe: (feedUrl: string) => ipcRenderer.invoke('podcasts:unsubscribe', feedUrl),
  },

  // Shell, Updates & Tray
  checkUpdates: () => ipcRenderer.invoke('app:checkUpdates'),
  openExternal: (url: string) => ipcRenderer.send('shell:openExternal', url),
  onTrayAction: (cb: (action: 'toggle' | 'prev' | 'next') => void) => {
    const handler = (_e: any, action: 'toggle' | 'prev' | 'next') => cb(action);
    ipcRenderer.on('tray:action', handler);
    return () => ipcRenderer.removeListener('tray:action', handler);
  },
});
