import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Play, RefreshCw } from 'lucide-react';
import Artwork from '../components/Artwork';
import TrackRow from '../components/TrackRow';
import { Track, usePlayerStore } from '../store';
import { usePlayer } from '../lib/usePlayer';

interface HomeChip {
  label: string;
  params: string;
}

interface HomeShelfItem {
  id: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  kind: 'song' | 'album' | 'playlist' | 'artist';
  duration: number;
}

interface HomeShelf {
  title: string;
  items: HomeShelfItem[];
}

interface HomeFeedData {
  chips: HomeChip[];
  shelves: HomeShelf[];
  tracks: Track[];
}

interface YouTubePlaylist {
  id: string;
  title: string;
  thumbnail: string;
  trackCount: string;
}

const FALLBACK_MODES = [
  { id: 'trending', label: 'Trending' },
  { id: 'global_top', label: 'Global Top' },
  { id: 'pop', label: 'Pop' },
  { id: 'hiphop', label: 'Hip-Hop' },
  { id: 'lofi', label: 'Chill & Lo-Fi' },
  { id: 'hindi', label: 'Bollywood' },
  { id: 'romantic', label: 'Romance' },
];

export default function HomePage() {
  const queryClient = useQueryClient();
  const [selectedMoodParams, setSelectedMoodParams] = useState<string>('');
  const [fallbackCategory, setFallbackCategory] = useState<string>('trending');
  const [selectedShelfItem, setSelectedShelfItem] = useState<HomeShelfItem | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { playTrack } = usePlayer();
  const { setQueue, history } = usePlayerStore();

  const { data: youtubeAccount } = useQuery({
    queryKey: ['ytmusicAccountStatus'],
    queryFn: () => window.electronAPI?.ytmusic.getAccountStatus() ?? Promise.resolve({ connected: false }),
    staleTime: 0,
  });

  const {
    data: youtubePlaylists = [],
    isLoading: youtubePlaylistsLoading,
    isError: youtubePlaylistsError,
    error: youtubePlaylistsLoadError,
    refetch: refetchYouTubePlaylists,
  } = useQuery<YouTubePlaylist[]>({
    queryKey: ['ytmusicLibraryPlaylists'],
    queryFn: () => window.electronAPI?.ytmusic.getLibraryPlaylists() ?? Promise.resolve([]),
    enabled: !!youtubeAccount?.connected,
  });

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const { data: homeFeed, isLoading: homeLoading, isFetching: homeFetching } = useQuery<HomeFeedData>({
    queryKey: ['homeFeed', selectedMoodParams],
    queryFn: async () => {
      const res = await window.electronAPI?.ytmusic?.getHomeFeed(selectedMoodParams, false);
      return {
        chips: res?.chips || [],
        shelves: res?.shelves || [],
        tracks: (res?.tracks || []).map((t: any) => ({ ...t, source: 'youtube' as const })),
      };
    },
    staleTime: 3 * 60 * 1000,
  });

  const { data: categoryTracks = [], isLoading: catLoading, isFetching: catFetching } = useQuery<Track[]>({
    queryKey: ['liveCategory', fallbackCategory],
    queryFn: async () => {
      const res = await window.electronAPI?.ytmusic.getCategory(fallbackCategory, false);
      return (res || []).map((t: any) => ({ ...t, source: 'youtube' as const }));
    },
    enabled: !selectedMoodParams,
    staleTime: 3 * 60 * 1000,
  });

  const { data: collectionTracks = [], isLoading: collectionLoading } = useQuery<Track[]>({
    queryKey: ['homeCollection', selectedShelfItem?.kind, selectedShelfItem?.id],
    queryFn: async () => {
      if (!selectedShelfItem) return [];
      const api = window.electronAPI?.ytmusic;
      if (!api) return [];
      const res =
        selectedShelfItem.kind === 'album'
          ? await api.getAlbum(selectedShelfItem.id)
          : selectedShelfItem.kind === 'artist'
          ? await api.getArtist(selectedShelfItem.id)
          : await api.getPlaylist(selectedShelfItem.id);
      return (res || []).map((t: any) => ({
        ...t,
        album: t.album || (selectedShelfItem.kind === 'album' ? selectedShelfItem.title : undefined),
        source: 'youtube' as const,
      }));
    },
    enabled: !!selectedShelfItem && selectedShelfItem.kind !== 'song',
  });

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const [freshFeed, freshCategory] = await Promise.all([
        window.electronAPI?.ytmusic?.getHomeFeed(selectedMoodParams, true),
        !selectedMoodParams
          ? window.electronAPI?.ytmusic?.getCategory(fallbackCategory, true)
          : Promise.resolve(null),
      ]);

      if (freshFeed) {
        queryClient.setQueryData(['homeFeed', selectedMoodParams], {
          chips: freshFeed.chips || [],
          shelves: freshFeed.shelves || [],
          tracks: (freshFeed.tracks || []).map((t: any) => ({ ...t, source: 'youtube' as const })),
        });
      }
      if (freshCategory) {
        queryClient.setQueryData(
          ['liveCategory', fallbackCategory],
          freshCategory.map((t: any) => ({ ...t, source: 'youtube' as const }))
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenShelfItem = (item: HomeShelfItem) => {
    if (item.kind === 'song') {
      const song: Track = {
        id: item.id,
        title: item.title,
        artist: item.subtitle || 'YouTube Music',
        thumbnail: item.thumbnail,
        duration: item.duration || 0,
        source: 'youtube',
      };
      setQueue([song, ...activeTracks.filter((t) => t.id !== song.id)], 0);
      playTrack(song);
      return;
    }
    setSelectedShelfItem(item);
  };

  const chips = homeFeed?.chips || [];
  const shelves = homeFeed?.shelves || [];
  const activeTracks: Track[] = useMemo(() => {
    const base = selectedMoodParams ? homeFeed?.tracks || [] : categoryTracks;
    if (base.length > 0) return base;
    return homeFeed?.tracks || [];
  }, [selectedMoodParams, homeFeed?.tracks, categoryTracks]);

  const busy = isRefreshing || homeFetching || catFetching;
  const loading = homeLoading && catLoading;

  if (selectedShelfItem) {
    return (
      <div className="p-6 space-y-6 pb-24">
        <button
          onClick={() => setSelectedShelfItem(null)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ChevronLeft size={15} /> Back to Home
        </button>

        <div className="flex items-center gap-5">
          <div className="w-28 h-28 rounded-xl overflow-hidden bg-surface-container-high shrink-0">
            <Artwork src={selectedShelfItem.thumbnail} iconSize={32} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-primary">
              {selectedShelfItem.kind}
            </p>
            <h1 className="text-2xl font-bold text-on-surface truncate">{selectedShelfItem.title}</h1>
            {selectedShelfItem.subtitle && (
              <p className="text-xs text-on-surface-variant truncate">{selectedShelfItem.subtitle}</p>
            )}
            {collectionTracks.length > 0 && (
              <button
                onClick={() => {
                  setQueue(collectionTracks, 0);
                  playTrack(collectionTracks[0]);
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                <Play size={13} fill="currentColor" /> Play All ({collectionTracks.length})
              </button>
            )}
          </div>
        </div>

        {collectionLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : collectionTracks.length > 0 ? (
          <div className="space-y-1">
            {collectionTracks.map((track, i) => (
              <TrackRow key={`${track.id}-${i}`} track={track} index={i} showIndex queue={collectionTracks} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-on-surface-variant py-12 text-center">No playable tracks found here.</p>
        )}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-7 pb-24">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-on-surface tracking-tight">{greeting}</h1>
        <button
          onClick={handleRefresh}
          disabled={busy}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-xs font-medium text-on-surface transition-colors disabled:opacity-50 border border-outline-variant/40"
        >
          <RefreshCw size={14} className={busy ? 'animate-spin text-primary' : ''} />
          <span>{busy ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Real YouTube Music mood chips when available */}
      {chips.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedMoodParams('')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              !selectedMoodParams
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            For You
          </button>
          {chips.map((chip) => {
            const active = selectedMoodParams === chip.params;
            return (
              <button
                key={chip.params}
                onClick={() => setSelectedMoodParams(chip.params)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Recently Played */}
      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-on-surface">Recently Played</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {history.slice(0, 12).map((track, i) => (
              <div
                key={`hist-${track.id}-${i}`}
                onClick={() => {
                  setQueue(history, i);
                  playTrack(track);
                }}
                className="group w-36 shrink-0 p-2 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors cursor-pointer space-y-2"
              >
                <div className="relative aspect-square rounded-lg overflow-hidden bg-surface-container-high">
                  <Artwork src={track.thumbnail} videoId={track.source === 'youtube' ? track.id : undefined} />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center">
                      <Play size={15} fill="currentColor" />
                    </div>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-on-surface truncate">{track.title}</p>
                  <p className="text-[11px] text-on-surface-variant truncate">{track.artist}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {youtubeAccount?.connected && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-on-surface">Your YouTube Music Playlists</h2>
          {youtubePlaylistsLoading ? (
            <div className="flex gap-3.5 overflow-hidden">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="w-40 shrink-0 aspect-square bg-surface-container rounded-xl animate-pulse" />
              ))}
            </div>
          ) : youtubePlaylistsError ? (
            <div className="flex items-center gap-3 text-xs text-error">
              <span>
                Could not load your YouTube Music playlists
                {youtubePlaylistsLoadError instanceof Error ? `: ${youtubePlaylistsLoadError.message}` : '.'}
              </span>
              <button
                onClick={() => refetchYouTubePlaylists()}
                className="text-primary font-semibold hover:underline"
              >
                Retry
              </button>
            </div>
          ) : youtubePlaylists.length > 0 ? (
            <div className="flex gap-3.5 overflow-x-auto pb-2">
              {youtubePlaylists.map((playlist) => (
                <div
                  key={playlist.id}
                  onClick={() =>
                    setSelectedShelfItem({
                      id: playlist.id,
                      title: playlist.title,
                      subtitle: playlist.trackCount,
                      thumbnail: playlist.thumbnail,
                      kind: 'playlist',
                      duration: 0,
                    })
                  }
                  className="group w-40 shrink-0 p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors cursor-pointer space-y-2"
                >
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-surface-container-high">
                    <Artwork src={playlist.thumbnail} iconSize={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-on-surface truncate">{playlist.title}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{playlist.trackCount}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-on-surface-variant">No playlists found in your YouTube Music library.</p>
          )}
        </section>
      )}

      {/* Live YouTube Music Shelves (Playlists, Albums, Releases) */}
      {shelves.map((shelf) => (
        <section key={shelf.title} className="space-y-3">
          <h2 className="text-base font-semibold text-on-surface">{shelf.title}</h2>
          <div className="flex gap-3.5 overflow-x-auto pb-2">
            {shelf.items.map((item, idx) => (
              <div
                key={`${shelf.title}-${item.id}-${idx}`}
                onClick={() => handleOpenShelfItem(item)}
                className="group w-40 shrink-0 p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors cursor-pointer space-y-2"
              >
                <div className="relative aspect-square rounded-lg overflow-hidden bg-surface-container-high">
                  <Artwork
                    src={item.thumbnail}
                    videoId={item.kind === 'song' ? item.id : undefined}
                    iconSize={24}
                  />
                  <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center">
                      <Play size={15} fill="currentColor" />
                    </div>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-on-surface truncate">{item.title}</p>
                  {item.subtitle && (
                    <p className="text-[11px] text-on-surface-variant truncate">{item.subtitle}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Playable Charts / Mood Tracks */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            {!selectedMoodParams &&
              FALLBACK_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setFallbackCategory(m.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    fallbackCategory === m.id
                      ? 'bg-secondary-container text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            {selectedMoodParams && (
              <h2 className="text-base font-semibold text-on-surface">
                {chips.find((c) => c.params === selectedMoodParams)?.label || 'Selection'}
              </h2>
            )}
          </div>

          {activeTracks.length > 0 && (
            <button
              onClick={() => {
                setQueue(activeTracks, 0);
                playTrack(activeTracks[0]);
              }}
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <Play size={12} fill="currentColor" /> Play All
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : activeTracks.length > 0 ? (
          <div className="space-y-1">
            {activeTracks.map((track, i) => (
              <TrackRow key={`${track.id}-${i}`} track={track} index={i} showIndex queue={activeTracks} />
            ))}
          </div>
        ) : (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm text-on-surface-variant">Could not load feed right now.</p>
            <button
              onClick={handleRefresh}
              className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-medium"
            >
              Retry
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
