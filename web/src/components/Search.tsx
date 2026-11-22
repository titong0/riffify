import * as Tabs from "@radix-ui/react-tabs";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AiOutlineClockCircle } from "react-icons/ai";
import { twMerge } from "tailwind-merge";
import { t } from "../i18n";
import { getRecentlyPlayed } from "../lib/storage";
import { ArtistLink } from "./common/ArtistLink";
import CTA, { ctaClass } from "./common/CTA";

const Search = () => {
  const tabs = [
    { display: t.search.tabs.artist, value: "artist" },
    { display: t.search.tabs.playlist, value: "playlist" },
    {
      display: <AiOutlineClockCircle size={30} className="mx-auto" aria-label={t.search.tabs.recent} />,
      value: "recent",
    },
  ];
  return (
    <Tabs.Root defaultValue="artist" className="overflow-hidden shadow-xs panel">
      <Tabs.List className="flex justify-around">
        {tabs.map((tab) => (
          <Tabs.Trigger
            key={tab.value}
            value={tab.value}
            className="w-full p-2 transition bg-tab border-b border-line border-l-2 first:border-l-0
              data-[state=active]:underline data-[state=active]:decoration-accent data-[state=active]:decoration-2
              data-[state=active]:underline-offset-4 data-[state=active]:border-b-2 data-[state=active]:cursor-default
              data-[state=inactive]:opacity-80 data-[state=inactive]:hover:bg-tab-hover"
          >
            {tab.display}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="artist" className="p-1 m-2">
        <ArtistTab />
      </Tabs.Content>
      <Tabs.Content value="playlist" className="p-1 m-2">
        <PlaylistTab />
      </Tabs.Content>
      <Tabs.Content value="recent">
        <RecentTab />
      </Tabs.Content>
    </Tabs.Root>
  );
};

const PLACEHOLDER_POSSIBILITIES = [
  "Sui generis",
  "Luis Alberto Spinetta",
  "Pescado Rabioso",
  "Arctic Monkeys",
  "Frank Ocean",
  "Little Simz",
  "Tyler, The Creator",
  "YSY A",
  "MF DOOM",
  "Ms. Lauryn Hill",
  "C. Tangana",
  "Kendrick Lamar",
  "Virus",
  "Queen",
  "Almendra",
  "Soda Stereo",
  "Invisible",
  "Serú Girán",
];

function ArtistTab() {
  const navigate = useNavigate();
  const [placeholder] = useState(
    () => PLACEHOLDER_POSSIBILITIES[Math.floor(Math.random() * PLACEHOLDER_POSSIBILITIES.length)],
  );
  return (
    <form
      className="flex flex-col justify-around h-40"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("artist") ?? "").trim();
        if (q) void navigate({ to: "/search", search: { q } });
      }}
    >
      <div>
        <label htmlFor="artist">{t.search.artistLabel}</label>
        <input
          id="artist"
          placeholder={placeholder}
          name="artist"
          className="w-full p-3 my-2 border border-line/20 rounded-box bg-field focus:border-line placeholder:text-faint"
          minLength={1}
          required
          type="text"
        />
      </div>
      <CTA type="submit" className="p-2 px-6">
        {t.search.submit}
      </CTA>
    </form>
  );
}

function PlaylistTab() {
  return (
    <div className="flex flex-col justify-around h-40 gap-2">
      <div>
        <label htmlFor="playlist">{t.search.playlistLabel}</label>
        <input
          id="playlist"
          disabled
          className="w-full p-3 my-2 border border-line/20 rounded-box bg-field opacity-60"
          type="text"
          placeholder={t.search.playlistPlaceholder}
        />
      </div>
      <Link to="/playlist" className={twMerge(ctaClass, "p-2 px-6")}>
        {t.search.goToPlaylist}
      </Link>
    </div>
  );
}

function RecentTab() {
  const [recentlyPlayed] = useState(getRecentlyPlayed);
  if (!recentlyPlayed.length)
    return <div className="flex items-center justify-center h-40">{t.search.noRecent}</div>;
  return (
    <div className="flex flex-col min-h-40 max-h-64 overflow-y-auto">
      {recentlyPlayed.map((artist) => (
        <ArtistLink
          className="border-b border-current last-of-type:border-b-0"
          key={artist.id}
          slug={artist.slug ?? String(artist.id)}
        >
          <div className="flex items-center p-2 hover:bg-hover">
            <img src={artist.pictureUrl} referrerPolicy="no-referrer" className="rounded-full size-8 shrink-0" alt="" />
            <span className="min-w-0 mx-2 break-words">{artist.name}</span>
          </div>
        </ArtistLink>
      ))}
    </div>
  );
}

export default Search;
