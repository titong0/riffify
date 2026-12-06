/**
 * UI copy. `en` defines the shape; every other language must satisfy `Messages`,
 * so a missing or misnamed string is a type error.
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const en = {
  common: {
    ok: "Cool",
    goHome: "Go home",
    goBack: "Go back",
    loading: "Loading…",
    tryAgain: "Try again",
  },
  nav: { home: "Home", support: "Support Sacala" },
  home: {
    title: "Sacala",
    kicker: "Today's song",
    tagline: { before: "Play", word: "heardle", after: "for", any: "any", end: "artist you want!" },
  },
  explainer: {
    title: "What is a heardle?",
    items: [
      "Every day (UTC), a random song for each artist is selected.",
      "You, your friends, a person on the other side of the planet:",
      "You try to guess today's song with as few seconds as possible.",
      "You can then compare your score and come back tomorrow for another challenge.",
    ],
    everyone: "Everyone",
    sameSong: "gets the same song.",
  },
  search: {
    tabs: { artist: "Artist", playlist: "Playlist", recent: "Recent" },
    artistLabel: "Type your artist's name",
    submit: "Search",
    playlistLabel: "Type your playlist's url",
    playlistPlaceholder: "Coming soon: Deezer, YouTube and Spotify playlists",
    goToPlaylist: "Go to playlist",
    noRecent: "You haven't played any heardles recently.",
    favorites: "Favorite heardles",
    resultsTitle: (q: string) => `Search results for ${q}`,
    resultsFor: "Results for:",
    noResults: "No results",
    noResultsFor: (q: string) => `for ${q || "an empty search"}`,
    fans: (count: string) => `${count} fans`,
  },
  artist: {
    pageTitle: (name: string) => `${name} heardle`,
    heading: "heardle",
    modes: { top: "Top songs", all: "ALL SONGS", burst: "Burst" },
    allSuffix: " (ALL SONGS)",
    notFoundTitle: "We couldn't find that artist",
    notFoundBody: "Search for them to play.",
    preparingNotice:
      "You are the first person to play this artist. Hang on while we gather their songs, it only takes a few seconds...",
    preparingWait: "Just wait, please",
    preparingReleases: (done: number, total: number) => `${done} of ${total} releases`,
    preparingEta: (seconds: number) => (seconds <= 3 ? "Almost there" : `About ${seconds} s left`),
  },
  game: {
    soundsLike: "This sounds like...",
    songPlaceholder: "Song name",
    toggleMenu: "Toggle song list",
    noMatches: "No songs match",
    skip: (seconds: string) => `Skip (+${seconds})`,
    noSkips: "No more skips",
    guess: "Guess",
    checking: "Checking...",
    skipped: "Skipped",
    play: "Play",
    pause: "Pause",
    loadingAudio: "Loading audio",
    volume: "Volume",
    favoriteAdd: "Add to favorites",
    favoriteRemove: "Remove from favorites",
    howToPlay: "How to play",
    rules: [
      "A random song is chosen every day, and you have to guess it.",
      "At first you only get to hear half a second of the song.",
      "Each fail or skip unlocks more playing time to guess the song.",
    ],
  },
  burst: {
    pageTitle: (name: string) => `${name} burst · Sacala`,
    heading: "burst",
    intro: (songs: number) => `${songs} songs against the clock. How fast can you get them?`,
    rules: (penalty: number) => [
      "Each song plays by itself. You get 3 tries.",
      `Every wrong guess and every pass adds ${penalty} seconds.`,
      "Lowest time wins.",
    ],
    daily: "Today's song",
    start: "Start",
    getReady: "Getting the songs ready...",
    song: (n: number, total: number) => `${n}/${total}`,
    best: "Best",
    time: "Time",
    more: (seconds: string) => `More (+${seconds})`,
    pass: "Pass",
    passed: "Passed",
    missed: "Missed",
    onAttempt: (n: number) => `Got it on try ${n}`,
    guessed: (n: number, total: number) => `${n} of ${total} guessed`,
    newBest: "New best!",
    again: "Another burst",
    shareText: (artist: string, guessed: number, total: number, seconds: string) =>
      guessed === total
        ? `I got ${total} ${artist} songs in ${seconds} s on Sacala`
        : `I got ${guessed} of ${total} ${artist} songs in ${seconds} s on Sacala`,
  },
  result: {
    won: "You won!",
    lost: "You lost..",
    lostSubtitle: "You failed miserably.",
    guessedIn: "You guessed the song in",
    attempts: (n: number): string => (n === 1 ? "attempt" : "attempts"),
    share: "Post your score",
    copy: "Copy result",
    listenOn: "Listen on Deezer",
    playAll: "Play ALL SONGS",
    playAllHint: "Harder: any song can come up",
    /** `seconds` is how much audio was unlocked, already formatted ("0.5s"). */
    shareText: (artist: string, n: number, seconds: string, squares: string) =>
      `I guessed today's ${artist} song in ${plural(n, "attempt", "attempts")} (${seconds}) on Sacala ${squares}`,
  },
  /** Link previews (WhatsApp, X…) for artist pages, filled in by a Pages Function. */
  og: {
    artistDescription: (name: string) => `Guess today's ${name} song with as few seconds as possible.`,
  },
  stats: {
    open: "Stats",
    title: "Stats for this artist",
    empty: "There are no stats for this artist yet. Finish a game first!",
    attemptsNeeded: "Attempts you needed",
    won: "Days won:",
    lost: "Days lost:",
    winRate: "Win-rate:",
  },
  errors: {
    generic: "Something went wrong",
    notFound: "We couldn't find that.",
    badRequest: "That request doesn't look right.",
    network: "Can't reach the server. Check your connection.",
    nothingHere: "Nothing here",
  },
  playlist: {
    title: "Playlist heardles are coming soon",
    body: "Deezer, YouTube and Spotify playlists are next on the list.",
    back: "Back home",
  },
  funding: {
    pageTitle: "Funding",
    title: "Give me money.",
    p1Before: "I know,",
    p1Red: " who does he think he is?",
    p1After:
      " why would I give money to a random web developer who, putting his heart and soul, made this amazing website (which I enjoy)?",
    noMoney: "I have no money",
    p2: "I develop this site mainly on weekends so I have to take some time off in order to bring new features. If you like the site and would like to support me, consider donating via PayPal",
    okLink: "Ok. give me the link",
    clickImage: "Click the image below to go to PayPal",
  },
};

export type Messages = typeof en;
