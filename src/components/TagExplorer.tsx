import { useEffect, useMemo, useState } from "react";

export type TagRecord = {
  id: string;
  url: string;
  title: string;
  excerpt: string;
  date: string;
  country: string;
  tags: string[];
  image?: string;
  pointCount: number;
};

type TagCount = [string, number];

function pluralRu(value: number, forms: [string, string, string]) {
  const mod100 = value % 100;
  const mod10 = value % 10;
  if (mod100 >= 11 && mod100 <= 19) return forms[2];
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}

export default function TagExplorer({
  indexUrl,
  tags,
}: {
  indexUrl: string;
  tags: TagCount[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [records, setRecords] = useState<TagRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(indexUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`Archive index: ${response.status}`);
        return response.json() as Promise<{ records: TagRecord[] }>;
      })
      .then((data) => {
        if (active) setRecords(data.records);
      })
      .catch(() => {
        if (active) setRecords([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [indexUrl]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initial = (params.get("tags") ?? "")
      .split(",")
      .map((tag) => tag.trim().toLocaleLowerCase("ru-RU"))
      .filter((tag) => tags.some(([known]) => known === tag));
    setSelected([...new Set(initial)]);
    setReady(true);
  }, [tags]);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (selected.length) {
      url.searchParams.set("tags", selected.join(","));
    } else {
      url.searchParams.delete("tags");
    }
    window.history.replaceState({}, "", url);
  }, [ready, selected]);

  const results = useMemo(
    () => records.filter((record) => (
      selected.every((tag) => record.tags.includes(tag))
    )),
    [records, selected],
  );

  const toggle = (tag: string) => {
    setSelected((current) => (
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag]
    ));
  };

  return (
    <div className="tag-explorer">
      <div className="tag-explorer__controls">
        <div className="tag-explorer__intro">
          <span>Логика пересечения</span>
          <p>Выберите несколько меток — останутся записи, где встречаются все выбранные хештеги.</p>
        </div>

        <div className="tag-filter-list" aria-label="Фильтр по хештегам">
          {tags.map(([tag, count]) => {
            const active = selected.includes(tag);
            return (
              <button
                type="button"
                className={active ? "is-active" : ""}
                aria-pressed={active}
                onClick={() => toggle(tag)}
                key={tag}
              >
                <span>#{tag}</span>
                <sup>{count}</sup>
              </button>
            );
          })}
        </div>
      </div>

      <div className="tag-explorer__summary">
        <div className="tag-equation">
          {selected.length ? (
            selected.map((tag, index) => (
              <span key={tag}>
                {index > 0 && <b>+</b>}
                <button type="button" onClick={() => toggle(tag)}>#{tag} ×</button>
              </span>
            ))
          ) : (
            <span className="tag-equation__empty">Все материалы архива</span>
          )}
        </div>
        <div>
          <strong>{loading ? "…" : results.length}</strong>
          <span>{loading ? "загружаем архив" : pluralRu(results.length, ["материал", "материала", "материалов"])}</span>
        </div>
        {selected.length > 0 && (
          <button className="tag-reset" type="button" onClick={() => setSelected([])}>
            Сбросить всё
          </button>
        )}
      </div>

      <div className="tag-result-grid">
        {results.map((record, index) => (
          <article className="tag-result-card" data-series={record.country.toLocaleLowerCase("ru-RU")} key={record.id}>
            <a className="tag-result-card__image" href={record.url}>
              {record.image ? (
                <img src={record.image} alt="" loading="lazy" />
              ) : (
                <span>{record.country.slice(0, 2).toLocaleUpperCase("ru-RU")}</span>
              )}
              <b>{String(index + 1).padStart(2, "0")}</b>
            </a>
            <div>
              <p>
                <span>{record.country}</span>
                <time>{record.date}</time>
                {record.pointCount > 0 && <span>{record.pointCount} geo</span>}
              </p>
              <h2><a href={record.url}>{record.title}</a></h2>
              <div className="tag-result-card__tags">
                {record.tags.map((tag) => (
                  <button
                    type="button"
                    className={selected.includes(tag) ? "is-active" : ""}
                    onClick={() => toggle(tag)}
                    key={tag}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>

      {!loading && !results.length && (
        <div className="tag-no-results">
          <strong>Такого пересечения пока нет</strong>
          <p>Уберите одну из меток или начните новую комбинацию.</p>
          <button type="button" onClick={() => setSelected([])}>Показать всё</button>
        </div>
      )}
    </div>
  );
}
