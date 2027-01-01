
/**
 * FILM LEDGER — TMDB Edge Function v2
 *
 * Required Supabase secret: TMDB_READ_TOKEN
 *
 * Supports:
 * - Action-based Film Ledger requests
 * - Path-based Film Ledger requests
 * - Movie and TV search
 * - Genre discovery
 * - Actor, director and studio search
 * - Trending recommendations
 * - Title details and watch providers
 */

const TOKEN = Deno.env.get("TMDB_READ_TOKEN");
const TMDB = "https://api.themoviedb.org/3";

type Media = "movie" | "tv";
type Params = Record<string, string>;
type Data = Record<string, any>;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};

class RequestError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS,
  });
}

function mediaType(value: unknown): Media {
  return value === "tv" ? "tv" : "movie";
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function queryText(value: unknown): string {
  return text(value).slice(0, 200);
}

function validId(value: unknown): number {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new RequestError("Invalid TMDB title ID.");
  }

  return id;
}

function pageNumber(value: unknown): string {
  const page = Number(value ?? 1);

  if (!Number.isInteger(page) || page < 1 || page > 500) {
    throw new RequestError("Invalid page number.");
  }

  return String(page);
}

async function request(
  path: string,
  params: Params = {},
): Promise<Data> {
  const url = new URL(TMDB + path);

  url.searchParams.set("language", "en-US");

  for (const [key, value] of Object.entries(params)) {
    if (value !== "") {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (response.status === 429) {
    throw new RequestError(
      "TMDB is temporarily rate limited. Try again shortly.",
      429,
    );
  }

  if (response.status === 404) {
    throw new RequestError("Title not found.", 404);
  }

  if (!response.ok) {
    console.error("TMDB request failed:", response.status);

    throw new RequestError(
      "Unable to retrieve TMDB information.",
      502,
    );
  }

  return await response.json();
}

// --------------------------------------------------
// NORMALIZED TITLE DATA
// --------------------------------------------------

function summary(item: Data, fallback?: Media) {
  const media = item.media_type ?? fallback;

  if (media !== "movie" && media !== "tv") {
    return null;
  }

  const id = Number(item.id ?? item.tmdbId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  if (item.adult === true) {
    return null;
  }

  const title = text(item.title || item.name);

  if (!title) {
    return null;
  }

  const date = text(
    item.release_date || item.first_air_date,
  );

  const poster = text(item.poster_path);

  const genreIds = Array.isArray(item.genre_ids)
    ? item.genre_ids
    : array(item.genres).map((genre) => genre.id);

  return {
    id,
    tmdbId: id,
    media,
    media_type: media,
    type: media,

    title,
    name: media === "tv" ? title : undefined,
    year: Number(date.slice(0, 4)) || null,

    poster,
    poster_path: poster,
    posterPath: poster,

    backdrop_path: item.backdrop_path || "",
    overview: item.overview || "",

    release_date: item.release_date || "",
    first_air_date: item.first_air_date || "",

    original_language: item.original_language || "",
    origin_country: array(item.origin_country),

    genre_ids: genreIds,

    vote_average: item.vote_average || 0,
    vote_count: item.vote_count || 0,
    popularity: item.popularity || 0,
  };
}

function uniqueResults(
  items: Data[],
  fallback?: Media,
) {
  const seen = new Set<string>();
  const results = [];

  for (const item of items) {
    if (!item) continue;

    const result = summary(item, fallback);

    if (!result) continue;

    const key = `${result.media_type}:${result.tmdbId}`;

    if (seen.has(key)) continue;

    seen.add(key);
    results.push(result);

    if (results.length >= 40) break;
  }

  return results;
}

function uniqueNames(items: unknown) {
  return [
    ...new Set(
      array(items)
        .map((item) => text(item?.name))
        .filter(Boolean),
    ),
  ];
}

function resultPage(data: Data, media?: Media) {
  const results = uniqueResults(
    array(data.results),
    media,
  );

  return {
    results,
    page: data.page ?? 1,
    total_pages: data.total_pages ?? 1,
    total_results: data.total_results ?? results.length,
  };
}

// --------------------------------------------------
// TITLE SEARCH
// --------------------------------------------------

async function titleSearch(
  media: Media | "multi",
  query: string,
  page = "1",
) {
  if (!query) {
    return { results: [] };
  }

  const data = await request(`/search/${media}`, {
    query,
    page,
    include_adult: "false",
  });

  return resultPage(
    data,
    media === "multi" ? undefined : media,
  );
}

// --------------------------------------------------
// ACTOR AND DIRECTOR SEARCH
// --------------------------------------------------

async function peopleSearch(
  media: Media,
  kind: "actor" | "director",
  query: string,
) {
  const people = await request("/search/person", {
    query,
    include_adult: "false",
  });

  const candidates = array(people.results)
    .filter((person) => Number.isSafeInteger(person?.id))
    .slice(0, 3);

  const credits = await Promise.all(
    candidates.map((person) =>
      request(
        `/person/${person.id}/${media}_credits`,
      )
    ),
  );

  const directorJobs = new Set([
    "Director",
    "Co-Director",
    "Series Director",
    "Creator",
  ]);

  const entries = credits.flatMap((credit) => {
    if (kind === "actor") {
      return array(credit.cast);
    }

    return array(credit.crew).filter((person) =>
      directorJobs.has(person.job)
    );
  });

  entries.sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0),
  );

  return {
    results: uniqueResults(entries, media),
  };
}

// --------------------------------------------------
// STUDIO SEARCH
// --------------------------------------------------

async function studioSearch(
  media: Media,
  query: string,
) {
  const companies = await request("/search/company", {
    query,
  });

  const ids = array(companies.results)
    .map((company) => company.id)
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .slice(0, 3);

  if (!ids.length) {
    return { results: [] };
  }

  const data = await request(`/discover/${media}`, {
    with_companies: ids.join("|"),
    include_adult: "false",
    sort_by: "popularity.desc",
  });

  return resultPage(data, media);
}

// --------------------------------------------------
// GENRE SEARCH
// --------------------------------------------------

async function genreSearch(
  media: Media,
  query: string,
) {
  if (query.toLowerCase() === "anime") {
    const data = await request(`/discover/${media}`, {
      with_genres: "16",
      with_original_language: "ja",
      include_adult: "false",
      sort_by: "popularity.desc",
    });

    return resultPage(data, media);
  }

  const data = await request(`/genre/${media}/list`);

  const term = query.toLowerCase() === "science fiction"
      && media === "tv"
    ? "sci-fi"
    : query.toLowerCase();

  const ids = array(data.genres)
    .filter((genre) =>
      text(genre.name).toLowerCase().includes(term)
    )
    .map((genre) => genre.id)
    .filter((id) => Number.isSafeInteger(id) && id > 0);

  if (!ids.length) {
    return { results: [] };
  }

  const result = await request(`/discover/${media}`, {
    with_genres: ids.join("|"),
    include_adult: "false",
    sort_by: "popularity.desc",
  });

  return resultPage(result, media);
}

// --------------------------------------------------
// DISCOVER — GENRES AND DECADES
// --------------------------------------------------

async function discover(
  media: Media,
  input: Data = {},
) {
  const params: Params = {
    include_adult: "false",
    sort_by: "popularity.desc",
    page: pageNumber(input.page),
  };

  // Only forward supported, validated filters.
  for (const key of ["with_genres", "with_companies"]) {
    const value = String(input[key] ?? "");

    if (value) {
      if (!/^\d+([,|]\d+)*$/.test(value) ||
          value.length > 150) {
        throw new RequestError(`Invalid ${key} filter.`);
      }

      params[key] = value;
    }
  }

  const language = text(input.with_original_language);

  if (language) {
    if (!/^[a-z]{2}$/.test(language)) {
      throw new RequestError("Invalid language filter.");
    }

    params.with_original_language = language;
  }

  const allowedSorts = new Set([
    "popularity.desc",
    "popularity.asc",
    "vote_average.desc",
    "vote_average.asc",
  ]);

  if (allowedSorts.has(input.sort_by)) {
    params.sort_by = input.sort_by;
  }

  const dateField = media === "movie"
    ? "primary_release_date"
    : "first_air_date";

  for (const suffix of ["gte", "lte"]) {
    const key = `${dateField}.${suffix}`;
    const date = text(input[key]);

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new RequestError("Invalid date filter.");
      }

      params[key] = date;
    }
  }

  // Optional decade shortcut, e.g. { decade: 1990 }
  if (input.decade != null && input.decade !== "") {
    const decade = Number(input.decade);

    if (
      !Number.isInteger(decade) ||
      decade < 1870 ||
      decade > 2100 ||
      decade % 10 !== 0
    ) {
      throw new RequestError("Invalid decade.");
    }

    params[`${dateField}.gte`] = `${decade}-01-01`;
    params[`${dateField}.lte`] = `${decade + 9}-12-31`;
  }

  const data = await request(
    `/discover/${media}`,
    params,
  );

  return resultPage(data, media);
}

// --------------------------------------------------
// TRENDING AND RECOMMENDED
// --------------------------------------------------

async function trending(
  media: Media | "all" = "all",
) {
  const data = await request(
    `/trending/${media}/week`,
  );

  return resultPage(
    data,
    media === "all" ? undefined : media,
  );
}

// --------------------------------------------------
// COMPLETE TITLE DETAILS
// Keep dated market events for release history, never current provider listings.
// Omit certifications, language fields and other unused data from this expansion.
function releaseHistory(data: Data) {
  if (!Array.isArray(data.release_dates?.results)) return {};
  return {
    release_dates: {
      results: data.release_dates.results
        .filter((market: Data) => /^[A-Z]{2}$/.test(text(market?.iso_3166_1)))
        .map((market: Data) => ({
          iso_3166_1: market.iso_3166_1,
          release_dates: array(market.release_dates)
            .filter((event) => Number.isInteger(event?.type) && event.type >= 1 && event.type <= 6)
            .map((event) => ({
              type: event.type,
              release_date: text(event.release_date).slice(0, 10),
              ...(event.type === 4 ? { note: text(event.note).slice(0, 160) } : {}),
            })),
        })),
    },
  };
}

// --------------------------------------------------

async function details(
  media: Media,
  id: number,
  legacy = false,
  extra: string[] = [],
) {
  const releasesOnly = media === "movie" && extra.length === 1 && extra[0] === "release_dates";
  const appended = releasesOnly ? extra : [...new Set(["credits", "watch/providers", ...extra])];
  const data = await request(`/${media}/${id}`, {
    append_to_response: appended.join(","),
  });

  const title = summary(data, media);

  if (!title) {
    throw new RequestError("Title not available.", 404);
  }

  // A lightweight lookup for previously saved films, no extra provider or credits fetch.
  if (releasesOnly) {
    return {
      id: title.id, title: title.title, media_type: media,
      origin_country: title.origin_country,
      ...releaseHistory(data),
    };
  }
  const credits = data.credits || {};

  const directors = array(credits.crew).filter(
    (person) =>
      ["Director", "Co-Director", "Series Director"]
        .includes(person.job),
  );

  const creators = array(data.created_by);
  const cast = array(credits.cast).slice(0, 25);
  const companies = array(data.production_companies);
  const genres = array(data.genres);
  const countries = array(data.production_countries);

  const countryCodes = [
    ...new Set([
      ...array(data.origin_country),
      ...countries.map((country) => country.iso_3166_1),
    ].filter(Boolean)),
  ];

  return {
    ...title,

    ...(media === "movie" && extra.includes("release_dates") ? releaseHistory(data) : {}),
    detailsLoaded: true,

    runtime: media === "movie"
      ? data.runtime || 0
      : data.episode_run_time?.[0] || 0,

    episode_run_time: array(data.episode_run_time),

    actors: uniqueNames(cast),

    directors: uniqueNames(
      legacy && media === "tv" && !directors.length
        ? creators
        : directors,
    ),

    creators: uniqueNames(creators),

    studios: uniqueNames(companies),

    genres: legacy ? uniqueNames(genres) : genres,
    genreIds: genres.map((genre) => genre.id),

    countries: countryCodes,
    production_countries: countries,
    production_companies: companies,
    origin_country: array(data.origin_country),

    credits: {
      cast,
      crew: directors,
    },

    created_by: creators,

    number_of_seasons: data.number_of_seasons ?? null,
    number_of_episodes: data.number_of_episodes ?? null,
    status: data.status || "",
    tagline: data.tagline || "",

    "watch/providers": data["watch/providers"] || {
      results: {},
    },
    ...(extra.includes("videos") ? { videos: data.videos ?? { results: [] } } : {}),
    ...(extra.includes("similar") ? { similar: resultPage(data.similar ?? {}, media) } : {}),
    ...(extra.includes("recommendations") ? { recommendations: resultPage(data.recommendations ?? {}, media) } : {}),
    ...(extra.length && media === "movie" ? { belongs_to_collection: data.belongs_to_collection ?? null } : {}),
  };
}

// --------------------------------------------------
// ORIGINAL FILM LEDGER REQUEST FORMAT
// --------------------------------------------------

async function handleAction(body: Data) {
  const media = mediaType(body.media);

  switch (body.action) {
    case "search": {
      const query = queryText(body.query);
      const kind = body.kind || "title";

      if (!query) {
        return { results: [] };
      }

      switch (kind) {
        case "title":
          return titleSearch(
            media,
            query,
            pageNumber(body.page),
          );

        case "actor":
        case "director":
          return peopleSearch(media, kind, query);

        case "studio":
          return studioSearch(media, query);

        case "genre":
          return genreSearch(media, query);

        default:
          throw new RequestError(
            "Unsupported search type.",
          );
      }
    }

    case "details":
      return details(media, validId(body.id), true);

    case "discover":
      return discover(media, body);

    case "recommended":
    case "trending":
      return trending(
        body.media === "all" ? "all" : media,
      );

    default:
      throw new RequestError("Unknown action.");
  }
}

// --------------------------------------------------
// NEW FILM LEDGER REQUEST FORMAT
// --------------------------------------------------

async function handlePath(
  path: string,
  params: Data = {},
) {
  // Explicit endpoint allowlist.
  // Arbitrary URLs and TMDB paths are not permitted.

  if (path === "/search/multi") {
    return titleSearch(
      "multi",
      queryText(params.query),
      pageNumber(params.page),
    );
  }

  if (path === "/search/movie" || path === "/search/tv") {
    return titleSearch(
      path.endsWith("/tv") ? "tv" : "movie",
      queryText(params.query),
      pageNumber(params.page),
    );
  }

  if (
    path === "/discover/movie" ||
    path === "/discover/tv"
  ) {
    return discover(
      path.endsWith("/tv") ? "tv" : "movie",
      params,
    );
  }

  if (
    path === "/trending/all/week" ||
    path === "/trending/movie/week" ||
    path === "/trending/tv/week"
  ) {
    const media = path.split("/")[2] as
      | Media
      | "all";

    return trending(media);
  }

  const match = path.match(/^\/(movie|tv)\/(\d+)$/);

  if (match) {
    return details(
      mediaType(match[1]),
      validId(match[2]),
    );
  }

  throw new RequestError("Unsupported TMDB endpoint.");
}

// --------------------------------------------------
// BASHER 1.4 URL-ENCODED GET COMPATIBILITY
// --------------------------------------------------
// URL path and query parameters are parsed once and constrained to
// the app's read-only TMDB endpoints. No caller-specified upstream URL,
// credentials, or arbitrary path is ever forwarded.
function getPath(req: Request): { path: string; params: Params } {
  const url = new URL(req.url);
  const paths = url.searchParams.getAll("path");
  if (paths.length !== 1 || [...url.searchParams.keys()].some(k => k !== "path")) {
    throw new RequestError("Exactly one metadata path is required.");
  }
  const raw = paths[0];
  if (!raw || raw.length > 2048 || /[\\#\u0000-\u001f\u007f]/.test(raw)) {
    throw new RequestError("Invalid metadata path.");
  }
  const question = raw.indexOf("?");
  const endpoint = question < 0 ? raw : raw.slice(0, question);
  const path = endpoint.startsWith("/") ? endpoint : "/" + endpoint;
  const params: Params = Object.create(null);
  const query = question < 0 ? "" : raw.slice(question + 1);
  for (const [key, value] of new URLSearchParams(query)) {
    if (Object.hasOwn(params, key) || value.length > 500) {
      throw new RequestError("Invalid metadata parameter.");
    }
    params[key] = value;
  }
  return { path, params };
}

function checkGetParams(params: Params, allowed: string[]) {
  for (const key of Object.keys(params)) {
    if (!allowed.includes(key)) {
      throw new RequestError("Unsupported metadata parameter.");
    }
  }
  if (params.include_adult !== undefined && params.include_adult !== "false") {
    throw new RequestError("Adult results are not supported.");
  }
  if (params.language !== undefined && params.language !== "en-US") {
    throw new RequestError("Unsupported metadata language.");
  }
}

async function handleGet(req: Request) {
  const { path, params } = getPath(req);
  const match = /^\/(search|discover)\/(movie|tv)$/.exec(path);
  if (match) {
    const media = mediaType(match[2]);
    if (match[1] === "search") {
      checkGetParams(params, ["query", "page", "include_adult", "language"]);
      return titleSearch(media, queryText(params.query), pageNumber(params.page));
    }
    const date = media === "movie" ? "primary_release_date" : "first_air_date";
    checkGetParams(params, ["page", "include_adult", "language", "with_genres",
      "with_original_language", "sort_by", date + ".gte", date + ".lte"]);
    return discover(media, params);
  }
  const trend = /^\/trending\/(movie|tv|all)\/week$/.exec(path);
  if (trend) {
    checkGetParams(params, ["page", "language", "include_adult"]);
    const media = trend[1] as Media | "all";
    const data = await request(path, { page: pageNumber(params.page) });
    return resultPage(data, media === "all" ? undefined : media);
  }
  const related = /^\/(movie|tv)\/([1-9][0-9]*)\/(recommendations|similar)$/.exec(path);
  if (related) {
    checkGetParams(params, ["page", "language", "include_adult"]);
    const media = mediaType(related[1]);
    const id = validId(related[2]);
    return resultPage(await request(`/${media}/${id}/${related[3]}`, {
      page: pageNumber(params.page),
    }), media);
  }
  const detail = /^\/(movie|tv)\/([1-9][0-9]*)$/.exec(path);
  if (detail) {
    checkGetParams(params, ["append_to_response", "language"]);
    const extra = params.append_to_response ? params.append_to_response.split(",") : [];
    const allowed = new Set(["credits", "watch/providers", "videos", "similar", "recommendations"]);
    if (detail[1] === "movie") allowed.add("release_dates");
    if (extra.length > allowed.size || extra.some(value => !allowed.has(value))) {
      throw new RequestError("Unsupported detail expansion.");
    }
    return details(mediaType(detail[1]), validId(detail[2]), false, extra);
  }
  const collection = /^\/collection\/([1-9][0-9]*)$/.exec(path);
  if (collection) {
    checkGetParams(params, ["language"]);
    const id = validId(collection[1]);
    const data = await request(`/collection/${id}`);
    return {
      id: data.id,
      name: data.name,
      parts: uniqueResults(array(data.parts), "movie"),
    };
  }
  throw new RequestError("Unsupported TMDB endpoint.");
}

// --------------------------------------------------
// MAIN EDGE FUNCTION
// --------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: CORS,
    });
  }

  if (req.method !== "POST" && req.method !== "GET") {
    return json({ error: "Method not allowed." }, 405);
  }

  if (!TOKEN) {
    return json({
      error: "TMDB is not configured.",
    }, 503);
  }

  try {
    if (req.method === "GET") return json(await handleGet(req));
    let body: Data;

    try {
      body = await req.json();
    } catch {
      throw new RequestError("Invalid JSON request.");
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new RequestError("Invalid request body.");
    }

    const params =
      body.params &&
      typeof body.params === "object" &&
      !Array.isArray(body.params)
        ? body.params
        : {};

    const result = typeof body.path === "string"
      ? await handlePath(body.path, params)
      : await handleAction(body);

    return json(result);

  } catch (error) {
    if (error instanceof RequestError) {
      return json({
        error: error.message,
        results: [],
      }, error.status);
    }

    console.error("Film Ledger TMDB error:", error);

    return json({
      error: "Unable to retrieve TMDB information.",
      results: [],
    }, 502);
  }
});
