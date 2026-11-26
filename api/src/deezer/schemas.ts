import { z } from "zod";

export const DeezerArtistSchema = z.object({
  id: z.number(),
  name: z.string(),
  picture_medium: z.string(),
  picture_xl: z.string().optional(),
  nb_fan: z.number().default(0),
  nb_album: z.number().default(0),
});

export const DeezerAlbumSchema = z.object({
  id: z.number(),
  title: z.string(),
  record_type: z.string(),
  /** Null for some releases (Björk has one); the artist picture stands in. */
  cover_medium: z
    .string()
    .nullable()
    .transform((cover) => cover ?? ""),
  release_date: z.string().optional(),
  /** Followers of the release; big discographies are fetched most followed first. */
  fans: z.number().optional(),
});

export const DeezerTrackSchema = z.object({
  id: z.number(),
  readable: z.boolean().default(true),
  title: z.string(),
  title_short: z.string(),
  title_version: z.string().default(""),
  duration: z.number(),
  rank: z.number().default(0),
  /** Identifies the recording: copies of it on compilations or reissues share it. */
  isrc: z.string().optional(),
  preview: z.string(),
  artist: z.object({ id: z.number() }),
});

export const page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), next: z.string().optional(), total: z.number().optional() });

export type DeezerArtist = z.infer<typeof DeezerArtistSchema>;
export type DeezerAlbum = z.infer<typeof DeezerAlbumSchema>;
export type DeezerTrack = z.infer<typeof DeezerTrackSchema>;
