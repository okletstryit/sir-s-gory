import { useEffect, useState } from "react";

type FallbackRecord = {
  url: string;
  title: string;
  excerpt: string;
  tags: string[];
};

type SearchResult = {
  url: string;
  title: string;
  excerpt: string;
};

let fallbackRecordsPromise: Promise<FallbackRecord[]> | undefined;

const baseUrl = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function withBase(path: string) {
  if (/^(?:[a-z]+:)?\/\//i.test(path) || (baseUrl !== "/" && path.startsWith(baseUrl))) {
    return path;
  }
  return `${baseUrl}${path.replace(/^\.?\//, "")}`;
}

function loadFallbackRecords(indexUrl: string) {
  fallbackRecordsPromise ??= fetch(indexUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Archive index: ${response.status}`);
      return response.json() as Promise<{ records: FallbackRecord[] }>;
    })
    .then((data) => data.records)
    .catch(() => []);
  return fallbackRecordsPromise;
}

export default function SearchBox({ indexUrl }: { indexUrl: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      setResults([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);

      try {
        // Pagefind is generated after Astro writes the static site, so this
        // import must stay opaque to the application bundler.
        const loadPagefind = new Function(
          "modulePath",
          "return import(modulePath)",
        ) as (modulePath: string) => Promise<{
          search: (value: string) => Promise<{
            results: Array<{ data: () => Promise<{
              url: string;
              excerpt: string;
              meta: { title?: string };
            }> }>;
          }>;
        }>;
        const pagefind = await loadPagefind(`${baseUrl}pagefind/pagefind.js`);
        const response = await pagefind.search(value);
        const data = await Promise.all(
          response.results.slice(0, 20).map((result: { data: () => Promise<{
            url: string;
            excerpt: string;
            meta: { title?: string };
          }> }) => result.data()),
        );

        setResults(data.map((item) => ({
          url: withBase(item.url),
          title: item.meta.title ?? "Материал",
          excerpt: item.excerpt,
        })));
      } catch {
        const needle = value.toLocaleLowerCase("ru-RU");
        const records = await loadFallbackRecords(indexUrl);
        setResults(
          records
            .filter((record) => (
              `${record.title} ${record.excerpt} ${record.tags.join(" ")}`
                .toLocaleLowerCase("ru-RU")
                .includes(needle)
            ))
            .slice(0, 20),
        );
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, indexUrl]);

  return (
    <div className="search-box">
      <label htmlFor="site-search">Что будем искать?</label>
      <div className="search-input-wrap">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          id="site-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Место, сюжет или хештег"
          autoComplete="off"
          autoFocus
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Очистить поиск">×</button>
        )}
      </div>

      <div className="search-status" aria-live="polite">
        {loading && "Ищем по путевому журналу…"}
        {!loading && query.length >= 2 && `${results.length} ${results.length === 1 ? "результат" : "результатов"}`}
      </div>

      {query.length < 2 ? (
        <div className="search-suggestions">
          <span>Попробуйте:</span>
          {["геопозиция", "турпрайс", "Белград", "Дурмитор"].map((item) => (
            <button type="button" onClick={() => setQuery(item)} key={item}>{item}</button>
          ))}
        </div>
      ) : (
        <div className="search-results">
          {results.map((result, index) => (
            <a className="search-result" href={result.url} key={result.url}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{result.title}</h2>
                <p dangerouslySetInnerHTML={{ __html: result.excerpt }} />
              </div>
              <b aria-hidden="true">↗</b>
            </a>
          ))}
          {!loading && !results.length && (
            <div className="search-empty">
              <strong>На этой тропе ничего не найдено</strong>
              <p>Попробуйте другое место, хештег или более короткий запрос.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
