import { Link } from "@tanstack/react-router";
import type React from "react";
import type { Mode } from "../../lib/pool";

type ArtistLinkProps = {
  /** Slug, or a Deezer id for artists saved before slugs existed (the page redirects). */
  slug: string;
  mode?: Mode;
  className?: string;
  children?: React.ReactNode;
};

/** Link to an artist's game: /artist/soda-stereo, or /artist/soda-stereo/all. */
export function ArtistLink({ slug, mode = "top", className, children }: ArtistLinkProps) {
  return (
    <Link to="/artist/$slug/{-$mode}" params={{ slug, mode: mode === "all" ? "all" : undefined }} className={className}>
      {children}
    </Link>
  );
}

/** URL path of an artist's game, for share links. */
export function artistPath(slug: string, mode: Mode = "top"): string {
  return `/artist/${encodeURIComponent(slug)}${mode === "all" ? "/all" : ""}`;
}

/** Link to an artist's burst mode: /burst/soda-stereo, or /burst/soda-stereo/all. */
export function BurstLink({ slug, mode = "top", className, children }: ArtistLinkProps) {
  return (
    <Link to="/burst/$slug/{-$mode}" params={{ slug, mode: mode === "all" ? "all" : undefined }} className={className}>
      {children}
    </Link>
  );
}
